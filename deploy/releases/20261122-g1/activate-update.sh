#!/bin/bash
set -euo pipefail
umask 077
release="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$release/../.." && pwd)"
if [ "$(id -u)" -ne 0 ]; then echo '请使用sudo运行，并在本机输入NAS密码。' >&2; exit 1; fi
if [ "$root" != /volume1/docker/english-learning ] || [ "$(uname -m)" != aarch64 ]; then
  echo '部署目录或架构不匹配，未更新。' >&2; exit 1
fi
exec 9> "$root/.release-update.lock"
if ! flock -n 9; then echo '另一次更新正在执行，请稍后再试。' >&2; exit 1; fi
cd "$release"
sha256sum -c image.sha256
docker load -i english-learning-g1-image.tar.gz
cd "$root"
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
# Validate the candidate beside the active file so relative mounts stay correct.
candidate="$root/.compose-g1-candidate.yaml"
cp "$release/compose.production.yaml" "$candidate"
docker compose --env-file config/production.env -f "$candidate" config --quiet
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
chmod 700 backups
previous="$root/backups/compose-before-g1-$stamp.yaml"
cp -p compose.production.yaml "$previous"
dump="$root/backups/before-g1-$stamp.dump"
"${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "$dump.partial"
mv "$dump.partial" "$dump"
chmod 600 "$dump" "$previous"
# This release changes presentation only: no database migration, DB/tunnel restart.
mv "$candidate" compose.production.yaml
if ! "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app || ! curl --max-time 15 -fsS http://127.0.0.1:3130/api/health >/dev/null; then
  echo '新应用未通过检查，正在恢复旧应用版本。' >&2
  cp -p "$previous" compose.production.yaml
  "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app
  exit 1
fi
curl --max-time 15 -fsS http://127.0.0.1:3130/api/health
printf '%s\n' '20261122-g1' > "$root/current-release"
chmod 644 "$root/current-release"
printf '\nG1更新完成；数据库和隧道保持运行，请通知我继续验证公网。\n'
"${compose[@]}" ps
