#!/usr/bin/env bash
# Upgrade an existing Caddy-hosted game. Keep the database outside the public tree.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
[[ $EUID == 0 ]] || { echo "Run with sudo"; exit 1; }
site=/var/www/naiwa
config=/etc/caddy/Caddyfile
unit=/etc/systemd/system/naiwa-rank.service
service=naiwa-rank.service
worker=/opt/naiwa-rank/ranking.py
files=(leaderboard.css leaderboard.js game.js app.js index.html)
for f in "${files[@]}" server/ranking.py; do test -s "$f"; done
test -s "$site/index.html"
test -s "$config"
grep -q 'leaderboard.js' index.html
grep -q '浙ICP备2026113949号-1' index.html
python3 -IB -c 'import sqlite3; compile(open("server/ranking.py").read(),"ranking.py","exec")'
systemctl is-active --quiet caddy
if [[ ! -e "$unit" ]]; then
  test ! -e "$worker"
  test -z "$(ss -lntH 'sport = :8766')"
fi
backup=$(mktemp -d /var/backups/naiwa-rank.XXXXXXXX)
echo "Backup $backup"
for file in "$config" "$worker" "$unit" "${files[@]/#/$site/}"; do
  if [[ -f "$file" ]]; then cp -a "$file" "$backup/"; fi
done
python3 -I - "$config" "$backup/Caddyfile.new" <<'PY'
from pathlib import Path
import re, sys
source, output = map(Path, sys.argv[1:])
text = source.read_text()
site = re.compile(r'(?m)^thuxuan\.com\s*\{\s*\n([ \t]*)root\s+\*\s+/var/www/naiwa[ \t]*$')
assert len(site.findall(text)) == 1, 'Review unexpected Caddy configuration'
route = """reverse_proxy /api/endless/* 127.0.0.1:8766 {
        header_up X-Real-IP {remote_host}
    }"""
if '/api/endless/' not in text:
    text = site.sub(lambda m: m[0] + '\n' + m[1] + route, text)
assert 'reverse_proxy /api/endless/* 127.0.0.1:8766' in text
output.write_text(text)
PY
caddy validate --config "$backup/Caddyfile.new" --adapter caddyfile >"$backup/validate.log" 2>&1 || {
  tail -n 6 "$backup/validate.log"
  exit 1
}
cat >"$backup/unit.new" <<'UNIT'
[Unit]
Description=Naiwa endless leaderboard
After=network.target

[Service]
DynamicUser=yes
StateDirectory=naiwa-rank
StateDirectoryMode=0700
Environment=RANK_DB=/var/lib/naiwa-rank/scores.sqlite3
ExecStart=/usr/bin/python3 -IB /opt/naiwa-rank/ranking.py
Restart=on-failure
RestartSec=3s
NoNewPrivileges=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectSystem=strict
ProtectHome=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_UNIX
UMask=0077
MemoryMax=192M
TasksMax=96

[Install]
WantedBy=multi-user.target
UNIT
rollback() {
  trap - ERR
  set +e
  echo "Deployment failed. Restoring previous release from $backup"
  for f in "${files[@]}"; do
    if [[ -f "$backup/$f" ]]; then cp -a "$backup/$f" "$site/$f"
    elif [[ -f "$site/$f" ]]; then mv "$site/$f" "$backup/failed.$f"; fi
  done
  cp -a "$backup/Caddyfile" "$config"
  systemctl reload caddy
  if [[ -f "$backup/naiwa-rank.service" ]]; then
    cp -a "$backup/naiwa-rank.service" "$unit"
    cp -a "$backup/ranking.py" "$worker"
    systemctl daemon-reload
    systemctl restart "$service"
  else
    systemctl disable --now "$service"
    if [[ -f "$unit" ]]; then mv "$unit" "$backup/failed.service"; fi
    if [[ -f "$worker" ]]; then mv "$worker" "$backup/failed.py"; fi
    systemctl daemon-reload
  fi
  exit 1
}
trap rollback ERR
install -D -m 0644 server/ranking.py "$worker"
install -m 0644 "$backup/unit.new" "$unit"
systemctl daemon-reload
systemctl enable "$service"
systemctl restart "$service"
url=/api/endless/board
curl --noproxy '*' --retry-connrefused --retry 4 --max-time 5 -fsS "http://127.0.0.1:8766$url" -o "$backup/check.json"
cat "$backup/Caddyfile.new" > "$config"
systemctl reload caddy
probe() {
  curl --noproxy '*' --resolve thuxuan.com:443:127.0.0.1 --max-time 8 -fsS "https://thuxuan.com$1"
}
probe "$url" | python3 -I -c 'import json, sys; assert "top" in json.load(sys.stdin)'
# Publish the entry point last, after all its dependencies are present.
for f in "${files[@]}"; do
  install -m 0644 "$f" "$site/.$f.rank-new"
  mv -f "$site/.$f.rank-new" "$site/$f"
done
for f in "${files[@]}"; do
  if [[ "$f" == index.html ]]; then probe / | cmp - "$f"
  else probe "/$f" | cmp - "$f"; fi
done
systemctl is-active "$service" caddy
trap - ERR
echo "ENDLESS_RANK_OK"
