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
if [ "$current" != 20261211-quest-v1 ] && [ "$current" != 20261211-progress-v1 ]; then echo '当前版本不在本更新的兼容范围，未修改应用。' >&2; exit 1; fi
cd "$release"
touch "$release/activation.log"
chmod 644 "$release/activation.log"
exec > >(tee -a "$release/activation.log") 2>&1
printf "\n=== Campus activation %s ===\n" "$(date -Iseconds)"
sha256sum -c image.sha256
echo '步骤1：核对或导入镜像。'
expected_id='sha256:20f394853f811ef0eb538efd52a4f733eaf451ac0ff39383527930aa99259b5c'
existing_id="$(docker image inspect english-learning:20261211-progress-v1 --format '{{.Id}}' 2>/dev/null || true)"
if [ "$existing_id" != "$expected_id" ]; then docker load -i english-learning-image.tar.gz; fi
loaded_id="$(docker image inspect english-learning:20261211-progress-v1 --format '{{.Id}}')"
if [ "$loaded_id" != 'sha256:20f394853f811ef0eb538efd52a4f733eaf451ac0ff39383527930aa99259b5c' ]; then echo "Loaded image config mismatch: $loaded_id" >&2; exit 1; fi
echo "镜像校验通过：$loaded_id"
cd "$root"
compose=(docker compose --env-file config/production.env -f compose.production.yaml)
candidate="$root/.compose-20261211-progress-v1-candidate.yaml"
cp "$release/compose.production.yaml" "$candidate"
echo '步骤2：检查生产配置。'
docker compose --env-file config/production.env -f "$candidate" config --quiet
echo '步骤3：备份数据库和配置。'
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p backups
chmod 700 backups
previous="$root/backups/compose-before-20261211-progress-v1-$stamp.yaml"
cp -p compose.production.yaml "$previous"
dump="$root/backups/before-20261211-progress-v1-$stamp.dump"
"${compose[@]}" exec -T database pg_dump -U english -d english_learning -Fc > "$dump.partial"
test -s "$dump.partial"
mv "$dump.partial" "$dump"
"${compose[@]}" exec -T database pg_restore --list < "$dump" > /dev/null
stat -c '备份文件：%n；字节：%s' "$dump" "$previous"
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
printf '%s\n' '20261211-progress-v1' > "$root/current-release"
chmod 644 "$root/current-release"
printf '\n能力课与个人学习路线更新完成；数据库和隧道保持运行。请通知我继续验证公网。\n'
printf '{"release":"20261211-progress-v1","status":"activated","previousRelease":"%s","imageConfigId":"%s","backupDump":"%s","backupBytes":%s,"previousCompose":"%s","audioFilesVerified":5141,"health":true,"at":"%s"}\n' "$current" "$loaded_id" "$(basename "$dump")" "$(stat -c %s "$dump")" "$(basename "$previous")" "$(date -Iseconds)" > "$release/activation-result.json"
chmod 644 "$release/activation-result.json"
"${compose[@]}" ps
