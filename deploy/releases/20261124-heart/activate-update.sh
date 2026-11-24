#!/bin/bash
set -Eeuo pipefail
trap 'code=$?; printf "激活失败：第%s行，退出码%s。日志：%s/activation.log\n" "$LINENO" "$code" "$release" >&2; exit "$code"' ERR
umask 077
release="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$release/../.." && pwd)"
if [ "$(id -u)" -ne 0 ]; then echo '请使用sudo运行，在NAS终端输入密码。' >&2; exit 1; fi
if [ "$root" != /volume1/docker/english-learning ] || [ "$(uname -m)" != aarch64 ]; then echo '目录或架构不匹配。' >&2; exit 1; fi
exec 9> "$root/.release-update.lock"
if ! flock -n 9; then echo '另一次更新正在执行。' >&2; exit 1; fi
current="$(cat "$root/current-release")"
if [ "$current" != 20261123-entry ] && [ "$current" != 20261124-heart ]; then echo '当前版本不在本更新的兼容范围，未修改应用。' >&2; exit 1; fi
cd "$release"
touch "$release/activation.log"
chmod 644 "$release/activation.log"
exec > >(tee -a "$release/activation.log") 2>&1
printf "\n=== Heart activation %s ===\n" "$(date -Iseconds)"
sha256sum -c image.sha256
echo '步骤1：核对或导入镜像。'
expected_id='sha256:633b2d72476a9e6a8a5717267d901824537f88436f73b204e15d297a2340554f'
existing_id="$(docker image inspect english-learning:20261123-refresh --format '{{.Id}}' 2>/dev/null || true)"
if [ "$existing_id" != "$expected_id" ]; then docker load -i english-learning-heart-image.tar.gz; fi
loaded_id="$(docker image inspect english-learning:20261123-refresh --format '{{.Id}}')"
if [ "$loaded_id" != 'sha256:633b2d72476a9e6a8a5717267d901824537f88436f73b204e15d297a2340554f' ]; then echo "Loaded image config mismatch: $loaded_id" >&2; exit 1; fi
echo "镜像校验通过：$loaded_id"
cd "$root"
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
candidate="$root/.compose-heart-candidate.yaml"
cp "$release/compose.production.yaml" "$candidate"
echo '步骤2：检查生产配置。'
docker compose --env-file config/production.env -f "$candidate" config --quiet
echo '步骤3：备份数据库和配置。'
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
chmod 700 backups
previous="$root/backups/compose-before-heart-$stamp.yaml"
cp -p compose.production.yaml "$previous"
dump="$root/backups/before-heart-$stamp.dump"
"${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "$dump.partial"
test -s "$dump.partial"
mv "$dump.partial" "$dump"
chmod 600 "$dump" "$previous"
# No snapshot format or SQL migration; the previous entry release remains compatible.
echo '步骤4：切换应用并核对全部音频。'
mv "$candidate" compose.production.yaml
if ! "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app || ! curl --max-time 15 -fsS http://127.0.0.1:3130/api/health >/dev/null || ! "${compose[@]}" exec -T app node < "$release/verify-audio.cjs"; then
  echo '应用检查失败，恢复兼容的原应用配置。' >&2
  cp -p "$previous" compose.production.yaml
  "${compose[@]}" up -d --no-deps --wait --wait-timeout 120 app
  exit 1
fi
curl --max-time 15 -fsS http://127.0.0.1:3130/api/health
printf '%s\n' '20261124-heart' > "$root/current-release"
chmod 644 "$root/current-release"
printf '\n界面与Heart女声更新完成；数据库和隧道保持运行。请通知我继续验证公网。\n'
"${compose[@]}" ps
