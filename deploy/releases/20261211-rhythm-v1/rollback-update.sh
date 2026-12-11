#!/bin/bash
set -Eeuo pipefail
umask 077
release="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$release/../.." && pwd)"
[ "$(id -u)" -eq 0 ]
[ "$root" = /volume1/docker/english-learning ]
exec 9> "$root/.release-update.lock"
flock -n 9
new="$(basename "$release")"
[ "$(cat "$root/current-release")" = "$new" ]
mapfile -t info < <(python3 - "$release/activation-result.json" <<'PY'
import json,re,sys
v=json.load(open(sys.argv[1]))
assert v['status']=='activated'
assert re.fullmatch(r'\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*',v['previousRelease'])
assert re.fullmatch(r'[A-Za-z0-9._-]+\.yaml',v['previousCompose'])
print(v['previousRelease'])
print(v['previousCompose'])
PY
)
[ "${#info[@]}" -eq 2 ]
old="${info[0]}"
previous="$root/backups/${info[1]}"
test -s "$previous"
cd "$root"
docker compose --env-file config/production.env -f "$previous" config --quiet
cp -p compose.production.yaml "$release/compose-before-rollback.yaml"
cp -p "$previous" compose.production.yaml
docker compose --env-file config/production.env -f compose.production.yaml \
  up -d --no-deps --wait --wait-timeout 120 app
curl --max-time 15 -fsS http://127.0.0.1:3130/api/health
if [ -f "$root/releases/$old/verify-audio.cjs" ]; then
  docker compose --env-file config/production.env -f compose.production.yaml \
    exec -T app node < "$root/releases/$old/verify-audio.cjs"
fi
printf '%s\n' "$old" > "$root/current-release"
chmod 644 "$root/current-release"
echo "Rolled back app to $old; database unchanged"
