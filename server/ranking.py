"""Loopback-only endless leaderboard. Python standard library, SQLite."""
import hashlib
import json
import math
import os
import re
import secrets
import sqlite3
import threading
import time
import unicodedata
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

TTL = 6 * 3600
TOP = 10
MAX_BODY = 512 * 1024
# Same world coordinates and radii as FrogJump. Decorations use an independent RNG.
LAYOUTS = (
    ((-80, -59), (0, -193), (125, -88)),
    ((-170, -95), (0, -119), (120, -89)),
    ((-116, -88), (0, -188), (81, -58)),
    ((-168, -107), (0, -126), (118, -87)),
    ((-81, -63), (0, -197), (132, -89)),
    ((-139, -91), (0, -136), (169, -108)),
)
SIZES = ((.91, 1), (.83, .9), (.75, .82), (.68, .74), (.61, .67), (.54, .6))
NAME = re.compile(r'[\u3400-\u4dbf\u4e00-\u9fffA-Za-z0-9_· -]{1,12}')
HEX = re.compile(r'[0-9a-f]{32}')


class Invalid(Exception):
    def __init__(self, code, status=400):
        self.code, self.status = code, status


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def randoms(state):
    while True:
        state ^= (state << 13) & 0xffffffff
        state ^= state >> 17
        state ^= (state << 5) & 0xffffffff
        yield state / 4294967296


def points(hits):
    """Every additional hit is worth one more point, up to five per leaf."""
    n = min(hits, 5)
    return n * (n + 1) // 2 + (hits - n) * n


def route(seed, rules):
    rng = randoms(seed)
    axis = (-72 if next(rng) < .5 else 72) if rules >= 2 else 0
    x = i = 0
    while True:
        if rules >= 2:
            local = x - axis
            turn = next(rng)
            if abs(local) <= 8:
                side = -1 if turn < .5 else 1
            else:
                side = -1 if local > 0 else 1
            limit = min(184, 100 - side * local)
            dx = side * (92 + int(next(rng) * (limit - 91)))
            dy = -(54 + int(next(rng) * 27))
            x += dx
        else:
            # A round opened before the update still uses the original layout.
            dx, dy = LAYOUTS[i % len(LAYOUTS)][int(next(rng) * 3)]
        lo, hi = SIZES[min(i, len(SIZES) - 1)]
        yield dx, dy, lo + (hi - lo) * next(rng)
        i += 1


def replay(seed, powers, elapsed, rules=1):
    """Score the actual landings, including the last splash. Never take a score from the client."""
    if not isinstance(powers, list) or not 1 <= len(powers) <= 20000:
        raise Invalid('moves')
    pads = route(seed, rules)
    streak = total = 0
    x = y = cx = cy = duration = 0
    for i, power in enumerate(powers):
        if type(power) not in (int, float) or not 0 <= power <= 1:
            raise Invalid('moves')
        dx, dy, size = next(pads)
        cx, cy = cx + dx, cy + dy
        ratio = (25 + 237 * power) / math.hypot(cx - x, cy - y)
        x, y = x + (cx - x) * ratio, y + (cy - y) * ratio
        radius = math.hypot((x - cx) / (44 * size), (y - cy) / (22 * size))
        hit = radius <= (1.08 if rules >= 3 else 1)
        if hit != (i < len(powers) - 1):
            raise Invalid('landing')
        if hit:
            streak = streak + 1 if radius <= .43 else 0
            total += max(1, min(5, streak))
        # Power never exceeds the fraction of the 900 ms charge held.
        duration += 380 + 240 * power + 900 * power
    if elapsed * 1000 + 120 < duration * .95:
        raise Invalid('timing')
    return len(powers) - 1, total


def connect(path):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    return db


def initialize(path):
    with closing(connect(path)) as db:
        db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS runs (
                ticket TEXT PRIMARY KEY, player TEXT NOT NULL, name TEXT NOT NULL,
                seed INTEGER NOT NULL, started REAL NOT NULL, score INTEGER, improved INTEGER
            );
            CREATE INDEX IF NOT EXISTS expiry ON runs(started);
            CREATE TABLE IF NOT EXISTS records (
                id INTEGER PRIMARY KEY, player TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
                best INTEGER NOT NULL, reached REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS standings ON records(best DESC, reached, id);
        """)
        if 'rules' not in {r['name'] for r in db.execute('PRAGMA table_info(runs)')}:
            db.execute('ALTER TABLE runs ADD COLUMN rules INTEGER NOT NULL DEFAULT 1')
        # Preserve published scores. Older rounds did not store individual landings.
        db.create_function('legacy_points', 1, points)
        with db:
            db.execute('BEGIN IMMEDIATE')
            if 'total' not in {r['name'] for r in db.execute('PRAGMA table_info(records)')}:
                db.execute('ALTER TABLE records ADD COLUMN total INTEGER')
                db.execute('ALTER TABLE runs ADD COLUMN total INTEGER')
            db.execute('UPDATE records SET total=legacy_points(best) WHERE total IS NULL')
            db.execute('UPDATE runs SET total=legacy_points(score) WHERE total IS NULL AND score IS NOT NULL')
            db.execute('CREATE INDEX IF NOT EXISTS by_points ON records(total DESC, reached, id)')


def start(db, body, now):
    rules = body.get('rules', 1)
    if type(rules) is not int or rules not in (1, 2, 3):
        raise Invalid('rules')
    raw, key = body.get('name'), body.get('player')
    if not isinstance(raw, str) or len(raw) > 64:
        raise Invalid('name')
    name = unicodedata.normalize('NFKC', raw).strip()
    if not NAME.fullmatch(name) or not re.search(r'[\u3400-\u4dbf\u4e00-\u9fffA-Za-z0-9]', name):
        raise Invalid('name')
    if not isinstance(key, str) or not HEX.fullmatch(key):
        raise Invalid('player')
    player = digest(key + ':' + name.casefold())
    ticket = secrets.token_hex(16)
    seed = secrets.randbelow(0xffffffff) + 1
    with db:
        db.execute('DELETE FROM runs WHERE started < ?', (now - TTL,))
        db.execute('INSERT INTO runs(ticket,player,name,seed,started,rules) VALUES (?,?,?,?,?,?)',
                   (digest(ticket), player, name, seed, now, rules))
    return dict(ticket=ticket, seed=seed, name=name)


def board(db, player=None):
    rows = db.execute('SELECT * FROM records ORDER BY total DESC, reached, id LIMIT ?', (TOP,))
    top = [dict(rank=i, name=r['name'], best=r['best'], bestPoints=r['total'], me=r['player'] == player)
           for i, r in enumerate(rows, 1)]
    return dict(top=top, total=db.execute('SELECT count(*) FROM records').fetchone()[0])


def finish(db, body, now):
    ticket = body.get('ticket')
    if not isinstance(ticket, str) or not HEX.fullmatch(ticket):
        raise Invalid('ticket')
    token = digest(ticket)
    with db:
        db.execute('BEGIN IMMEDIATE')
        run = db.execute('SELECT * FROM runs WHERE ticket=?', (token,)).fetchone()
        if not run or run['started'] < now - TTL:
            raise Invalid('expired', 410)
        player, score, improved = run['player'], run['score'], run['improved']
        total = run['total']
        if score is None:
            score, total = replay(run['seed'], body.get('powers'), now - run['started'], run['rules'])
            improved = db.execute("""
                INSERT INTO records(player,name,best,total,reached) VALUES (?,?,?,?,?)
                ON CONFLICT(player) DO UPDATE SET best=excluded.best, total=excluded.total, reached=excluded.reached
                WHERE excluded.total > records.total
            """, (player, run['name'], score, total, now)).rowcount
            db.execute('UPDATE runs SET score=?, total=?, improved=? WHERE ticket=?', (score, total, improved, token))
        me = db.execute('SELECT * FROM records WHERE player=?', (player,)).fetchone()
        rank = 1 + db.execute("""
            SELECT count(*) FROM records WHERE total > ?
            OR (total = ? AND (reached, id) < (?, ?))
        """, (me['total'], me['total'], me['reached'], me['id'])).fetchone()[0]
        return dict(**board(db, player), rank=rank, score=score, best=me['best'],
                    points=total, bestPoints=me['total'],
                    name=me['name'], improved=bool(improved))


class RankServer(ThreadingHTTPServer):
    request_queue_size = 64

    def __init__(self, address, path):
        initialize(path)
        self.path = path
        self.rates = {}
        self.lock = threading.Lock()
        self.minute = 0
        super().__init__(address, Handler)

    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(10)
        return conn, addr

    def limit(self, ip, action):
        with self.lock:
            minute = int(time.monotonic() // 60)
            if minute != self.minute:
                self.minute = minute
                self.rates.clear()
            key = ip, action
            self.rates[key] = self.rates.get(key, 0) + 1
            if self.rates[key] > (600 if action == 'board' else 300):
                raise Invalid('slow_down', 429)


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, value):
        data = json.dumps(value, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def read_body(self, action):
        if self.headers.get_content_type() != 'application/json' or self.headers.get('Transfer-Encoding'):
            raise Invalid('json', 415)
        size = int(self.headers.get('Content-Length', '0'))
        if not 0 < size <= (1024 if action == 'start' else MAX_BODY):
            raise Invalid('size', 413)
        body = json.loads(self.rfile.read(size).decode('utf-8'))
        if not isinstance(body, dict):
            raise Invalid('json')
        return body

    def serve(self):
        action = {'/api/endless/board': 'board', '/api/endless/start': 'start',
                  '/api/endless/finish': 'finish'}.get(urlsplit(self.path).path)
        if not action or (action == 'board') != (self.command == 'GET'):
            raise Invalid('not_found', 404)
        if self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin', 'none'):
            raise Invalid('origin', 403)
        origin = self.headers.get('Origin')
        if origin and urlsplit(origin).netloc != self.headers.get('Host'):
            raise Invalid('origin', 403)
        # The Caddy route replaces the client-provided header.
        self.server.limit(self.headers.get('X-Real-IP', self.client_address[0]), action)
        body = self.read_body(action) if action != 'board' else None
        with closing(connect(self.server.path)) as db:
            if action == 'board':
                db.execute('BEGIN')
                return board(db)
            return (start if action == 'start' else finish)(db, body, time.time())

    def do_GET(self):
        try:
            value = self.serve()
        except Invalid as exc:
            self.reply(exc.status, dict(error=exc.code))
        except (ValueError, RecursionError):
            self.reply(400, dict(error='json'))
        except sqlite3.Error:
            self.reply(503, dict(error='storage'))
        else:
            self.reply(200, value)

    do_POST = do_GET


if __name__ == '__main__':
    RankServer(('127.0.0.1', 8766), os.environ['RANK_DB']).serve_forever()
