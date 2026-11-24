#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(id -u)" -ne 0 ]; then
  echo '请使用 sudo bash activate.sh，在本机输入NAS密码。' >&2
  exit 1
fi
if [ "$(uname -m)" != aarch64 ]; then echo '此发布包仅供ARM64 NAS使用。' >&2; exit 1; fi
sha256sum -c images.sha256
docker compose --env-file config/production.env -f compose.production.yaml config --quiet
docker load -i english-learning-image.tar.gz
docker load -i postgres-image.tar.gz
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
"${compose[@]}" up -d --wait --wait-timeout 120 database
# Back up before migrations when this is a repeat activation.
if "${compose[@]}" exec -T database sh -c 'pg_isready -U english -d english_learning >/dev/null'; then
  mkdir -p backups
  chmod 700 backups
  "${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "backups/before-migrate-$(date +%Y%m%d-%H%M%S).dump"
  chmod 600 backups/*.dump
fi
"${compose[@]}" run --rm migrate
"${compose[@]}" up -d app tunnel
for attempt in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:3130/api/health >/dev/null; then
    echo '英语应用已启动：http://127.0.0.1:3130/api/health'
    "${compose[@]}" ps
    exit 0
  fi
  sleep 2
done
echo '应用未通过健康检查；保留数据库与日志，请联系我继续检查。' >&2
exit 1
