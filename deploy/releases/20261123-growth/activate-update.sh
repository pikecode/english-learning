#!/bin/bash
set -euo pipefail
umask 077
release="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$release/../.." && pwd)"
if [ "$(id -u)" -ne 0 ]; then echo '请使用sudo运行，在NAS终端输入密码。' >&2; exit 1; fi
if [ "$root" != /volume1/docker/english-learning ] || [ "$(uname -m)" != aarch64 ]; then echo '目录或架构不匹配。' >&2; exit 1; fi
exec 9> "$root/.release-update.lock"
if ! flock -n 9; then echo '另一次更新正在执行。' >&2; exit 1; fi
current="$(cat "$root/current-release")"
if [ "$current" != 20261123-goals ] && [ "$current" != 20261123-growth ]; then echo '当前版本不在本更新的兼容范围，未修改应用。' >&2; exit 1; fi
cd "$release"
sha256sum -c image.sha256
docker load -i english-learning-growth-image.tar.gz
cd "$root"
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
candidate="$root/.compose-growth-candidate.yaml"
cp "$release/compose.production.yaml" "$candidate"
docker compose --env-file config/production.env -f "$candidate" config --quiet
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
chmod 700 backups
previous="$root/backups/compose-before-growth-$stamp.yaml"
cp -p compose.production.yaml "$previous"
dump="$root/backups/before-growth-$stamp.dump"
"${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "$dump.partial"
test -s "$dump.partial"
mv "$dump.partial" "$dump"
chmod 600 "$dump" "$previous"
# No snapshot format or SQL migration. The goals release remains compatible with saved records.
mv "$candidate" compose.production.yaml
if ! "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app || ! curl --max-time 15 -fsS http://127.0.0.1:3130/api/health >/dev/null; then
  echo '应用检查失败，恢复兼容的原应用配置。' >&2
  cp -p "$previous" compose.production.yaml
  "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app
  exit 1
fi
curl --max-time 15 -fsS http://127.0.0.1:3130/api/health
printf '%s\n' '20261123-growth' > "$root/current-release"
chmod 644 "$root/current-release"
printf '\n成长点与过程成就更新完成；数据库和隧道保持运行。请通知我继续验证公网。\n'
"${compose[@]}" ps
