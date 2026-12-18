import json
import math
from pathlib import Path
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from unittest.mock import patch

import ranking as rank


def moves(seed, score):
    rng = rank.randoms(seed)
    path = []
    for i in range(score):
        d = rank.LAYOUTS[i % len(rank.LAYOUTS)][int(next(rng) * 3)]
        next(rng)
        path.append((math.hypot(*d) - 25) / 237)
    return path + [0]


class Scores(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / 'test.db'
        rank.initialize(self.path)
        self.db = rank.connect(self.path)
        self.addCleanup(self.db.close)

    def submit(self, name, score, t=100, player='a'*32):
        run = rank.start(self.db, dict(name=name, player=player), t)
        body = dict(ticket=run['ticket'], powers=moves(run['seed'], score))
        return rank.finish(self.db, body, t+60)

    def test_best_ties_and_same_name(self):
        self.assertEqual(self.submit('荷叶', 4)['rank'], 1)
        self.assertEqual(self.submit('荷叶', 4, 101, 'b'*32)['rank'], 2)
        poor = self.submit('荷叶', 0, 102)
        self.assertEqual((poor['score'], poor['best'], poor['rank']), (0, 4, 1))
        self.assertFalse(poor['improved'])
        self.assertEqual(self.submit('荷叶', 5, 103, 'b'*32)['rank'], 1)
        self.assertEqual(self.submit('荷叶', 5, 104)['rank'], 2)
        with closing(rank.connect(self.path)) as db:
            self.assertEqual(rank.board(db)['total'], 2)

    def test_below_board(self):
        for i in range(12):
            self.submit('小蛙' + str(i), 1, 100+i)
        result = self.submit('排在榜外', 0, 113)
        self.assertEqual((result['rank'], len(result['top'])), (13, 10))
        self.assertFalse(any(r['me'] for r in result['top']))
        self.assertNotIn('player', str(result))

    def test_invalid(self):
        for name in ('', '  ', '蛙'*13, '<img>', '😂', '---', None):
            with self.assertRaises(rank.Invalid):
                rank.start(self.db, dict(name=name, player='a'*32), 0)
        run = rank.start(self.db, dict(name='小蛙', player='a'*32), 0)
        for powers in ([], [False], [1.01], [0, 0], moves(run['seed'], 1)[:-1], [float('nan')]):
            with self.assertRaises(rank.Invalid):
                rank.finish(self.db, dict(**run, powers=powers), 100)
        for when in (.01, rank.TTL+1):
            with self.assertRaises(rank.Invalid):
                rank.finish(self.db, dict(**run, powers=[0]), when)
        self.assertEqual(rank.board(self.db)['total'], 0)

    def test_simultaneous_retries(self):
        run = rank.start(self.db, dict(name='奶蛙', player='1'*32), 0)

        def submit(i):
            with closing(rank.connect(self.path)) as db:
                return rank.finish(db, dict(**run, powers=moves(run['seed'], i)), 100)
        with ThreadPoolExecutor(6) as pool:
            results = list(pool.map(submit, range(1, 13)))
        self.assertEqual(len({r['score'] for r in results}), 1)
        self.assertEqual(rank.board(self.db)['total'], 1)

    def test_http(self):
        server = rank.RankServer(('127.0.0.1', 0), self.path)
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        url = 'http://127.0.0.1:%d/api/endless/' % server.server_port

        def fetch(action, body=None, origin=None):
            headers = {'Content-Type': 'application/json'}
            if origin:
                headers['Origin'] = origin
            req = urllib.request.Request(url+action, json.dumps(body).encode() if body else None, headers)
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req) as r:
                self.assertEqual(r.headers['Cache-Control'], 'no-store')
                return json.load(r)

        with self.assertRaises(urllib.error.HTTPError) as problem:
            fetch('start', dict(name='A', player='1'*32), 'https://example.org')
        self.assertEqual(problem.exception.code, 403)
        run = fetch('start', dict(name='荷塘', player='a'*32))
        with patch.object(rank.time, 'time', return_value=rank.time.time()+100):
            result = fetch('finish', dict(ticket=run['ticket'], powers=moves(run['seed'], 8)))
        self.assertEqual(result['score'], 8)
        self.assertEqual(fetch('board?_fresh=a')['top'], [dict(rank=1, name='荷塘', best=8, bestPoints=30, me=False)])

    def test_cross_version_points(self):
        self.assertEqual([rank.points(i) for i in range(8)], [0, 1, 3, 6, 10, 15, 20, 25])
        self.submit('奶蛙', 4)
        for hits in (3, 6):
            run = rank.start(self.db, dict(name='奶蛙', player='a'*32, rules=2), 300)
            pads = rank.route(run['seed'], 2)
            charges = [(math.hypot(*next(pads)[:2]) - 25) / 237 for _ in range(hits)]
            result = rank.finish(self.db, dict(ticket=run['ticket'], powers=charges+[0]), 400)
            self.assertEqual(result['points'], rank.points(hits))
            self.assertEqual(result['bestPoints'], rank.points(max(hits, 4)))
            self.assertEqual(result['total'], 1)
            self.assertEqual(result['bestPoints'], result['top'][0]['bestPoints'])

    def test_browser_physics_match(self):
        sample = Path(__file__).with_name('replay-test.js')
        results = json.loads(subprocess.check_output(['node', str(sample)]))
        for run in results:
            hits = rank.replay(run['seed'], run['powers'], 500, 2)
            self.assertEqual(hits, run['score'])
            self.assertEqual(rank.points(hits), run['points'])


if __name__ == '__main__':
    unittest.main()
