#!/bin/bash
set -euo pipefail
umask 077
release="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$release/../.." && pwd)"
if [ "$(id -u)" -ne 0 ]; then echo '请使用sudo运行，在NAS终端输入密码。' >&2; exit 1; fi
if [ "$root" != /volume1/docker/english-learning ] || [ "$(uname -m)" != aarch64 ]; then
  echo '部署目录或架构不匹配，未更新。' >&2; exit 1
fi
exec 9> "$root/.release-update.lock"
if ! flock -n 9; then echo '另一次更新正在执行，请稍后再试。' >&2; exit 1; fi
cd "$release"
sha256sum -c image.sha256
docker load -i english-learning-f2-image.tar.gz
cd "$root"
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
candidate="$root/.compose-f2-candidate.yaml"
cp "$release/compose.production.yaml" "$candidate"
docker compose --env-file config/production.env -f "$candidate" config --quiet
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
chmod 700 backups
previous="$root/backups/compose-before-f2-$stamp.yaml"
cp -p compose.production.yaml "$previous"
dump="$root/backups/before-f2-$stamp.dump"
"${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "$dump.partial"
test -s "$dump.partial"
mv "$dump.partial" "$dump"
chmod 600 "$dump" "$previous"
# F2 adds a ninth snapshot key, but no SQL schema migration.
# G1 cannot read that format. Never automatically downgrade to G1 after serving F2.
mv "$candidate" compose.production.yaml
if ! "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app || ! curl --max-time 15 -fsS http://127.0.0.1:3130/api/health >/dev/null; then
  echo 'F2未通过启动检查；已保留生产备份及原配置。为保护新增句子记录，未自动降级到G1。' >&2
  echo '请保留现场并提供app日志的错误信息，勿恢复数据库或删除数据卷。' >&2
  exit 1
fi
curl --max-time 15 -fsS http://127.0.0.1:3130/api/health
printf '%s\n' '20261123-f2' > "$root/current-release"
chmod 644 "$root/current-release"
printf '\nF2更新完成，数据库和隧道保持运行。刷新旧页面；请通知我继续验证公网。\n'
"${compose[@]}" ps
