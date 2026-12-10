# 发布操作手册：本地 → NAS → english.ompeak.com

更新：2026-11-26。适用对象：接手本项目的新对话/开发者。**这是实际执行手册，不只是部署历史。**

## 0. 先明确本次是否真的要发布

本次只补文档，不执行发布。已知线上为`20261125-campus`，本地有后续未提交、未部署原型，用户尚未认可其体验。新窗口收到用户“部署”等指令后，依本手册执行；不要读完文档就自动上线。

先读`docs/conversation-handoff.md`和`AGENTS.md`，保留未提交代码。不能把旧校园发布包再次激活当成发布当前代码。

成功标准：新代码在ARM64生产镜像通过必要验证，NAS备份完成且应用更新，公网完整学习路径/账号/音频通过，最后更新版本与证据。只完成上传或看到容器healthy，不等于发布完成。

## 1. 固定信息与三种环境

| 项目 | 值 |
| --- | --- |
| 项目根目录 | `/Users/ompeak/work/peak/worknas/english-learning` |
| 本地开发 | `http://localhost:3100` |
| 本地Docker生产检查 | `http://localhost:3131`，Compose项目`english-release-check` |
| NAS SSH | `peak@192.168.31.46`（旧地址 `192.168.31.48` 作 `HostKeyAlias` 严格主机密钥校验），密钥`~/.ssh/ugreen_peak_ed25519` |
| NAS架构 | `aarch64`，构建目标`linux/arm64` |
| NAS项目目录 | `/volume1/docker/english-learning` |
| NAS app端口 | `127.0.0.1:3130` |
| NAS正式配置 | `compose.production.yaml`、`config/production.env` |
| 当前版本文件 | NAS项目根目录的`current-release` |
| 公网 | `https://english.ompeak.com` |
| 云服务器 | `47.92.236.28`，既有nginx/TLS/frps与NAS frpc转发；正常应用发布不修改它们 |

**不要混淆3131与3130。不要用根目录开发用`compose.yaml`覆盖NAS正式配置。**

### 凭据使用已有授权

用户已经明确授权助手使用项目`.env`里的NAS sudo密码代为操作，无需每次要求用户手动跑sudo脚本。

- `.env`此前是单行原始密码，并不一定是dotenv。不要`cat .env`、`source .env`或`export $(...)`。
- 不把密码放进shell参数、环境打印、发布包、Git、截图或对话。
- 应用本地配置`.env.local`、本地生产配置和NAS生产配置与这个NAS密码文件是不同用途。
- 安全激活入口已存在：`deploy/activate-with-local-secret.py`。它读取本地忽略文件，经stdin供给sudo，并脱敏输出。
- 不修改SSH/sudoers来省步骤；不把生产配置拉到公共日志里。

## 2. 连接检查与发布编号

以下命令都从项目根目录执行。新shell要重新设置这些变量；不要复用系统变量HOME等作为任务变量。

```sh
cd /Users/ompeak/work/peak/worknas/english-learning
export ENGLISH_RELEASE=20261126-focus-v1
export ENGLISH_BASE_RELEASE=20261125-campus
```

上面是编号示例，不是“必须部署的版本”。选一个**未用过**的`YYYYMMDD-小写名`；基础版本必须以NAS实际值为准。

```sh
ssh -o BatchMode=yes -o ConnectTimeout=8 \
  -i ~/.ssh/ugreen_peak_ed25519 peak@192.168.31.48 \
  'cat /volume1/docker/english-learning/current-release; uname -m'
```

- `Connection refused`：请用户仅开启NAS SSH，回复“已开启”后继续。可以先完成本地发布准备，但不能宣布已上线。
- `Permission denied`：检查现有密钥/账户，不打印密码尝试暴力登录。
- 返回版本与预期不同：先核对新的发布证据，再更新`ENGLISH_BASE_RELEASE`和兼容范围，不能强行覆盖。
- SSH首次主机指纹改变：核对真实主机，不通过禁用host key检查绕过。

## 3. 发布前检查：当前源码，不是旧截图

```sh
mkdir -p tmp/browser
npm run typecheck
npm run check:learning
npm run check:content
npm run build
```

构建前还要核对`db/migrations`是否有已修改或未跟踪迁移，以及同步格式是否变化。有数据库/不兼容格式变化时停止套用本手册的无迁移模板，先制定对应的兼容与恢复方案。

当前原型相关浏览器检查：

```sh
node scripts/browser/student-journey.mjs
node scripts/browser/student-prototype-states.mjs
node scripts/browser/notice-time-course.mjs
node scripts/browser/account-entry.mjs
```

先确认开发服务3100仍在运行，必要时使用现有`.env.local`启动`npm run dev -- --port 3100`。不覆盖现有环境文件。运行测试期间冻结src/scripts；有新改动就重新验证受影响范围。

重要现状：许多旧浏览器脚本期待旧海报/旧导航/旧prepare阶段。不能声称`check:browser`全套通过；定稿发布应更新受影响旧断言、扩大必要回归，并如实写明范围。失败要定位，不是删掉检查。

## 4. ARM64构建与离线npm缓存

Dockerfile当前使用`tmp/deploy-npm-cache/_cacache`做离线安装。`node_modules`和凭据不进入Docker上下文。

```sh
docker info --format '{{.Architecture}}'
test -d tmp/deploy-npm-cache/_cacache
docker build --platform linux/arm64 --pull=false \
  -t "english-learning:${ENGLISH_RELEASE}" .
```

日志建议重定向到`tmp/${ENGLISH_RELEASE}-image.log`，只摘录必要信息。

### 缓存缺失或报ENOTCACHED

不要立刻修改Dockerfile绕开离线构建。根据锁文件补缓存，包括Linux平台可选包；这一步只缓存包，不覆盖现有node_modules：

```python
# 在项目根目录执行：python3 - <<'PY' ... PY
import json, subprocess
from pathlib import Path
cache = Path('tmp/deploy-npm-cache')
cache.mkdir(parents=True, exist_ok=True)
lock = json.loads(Path('package-lock.json').read_text())
urls = sorted({p['resolved'] for p in lock['packages'].values()
               if isinstance(p, dict) and isinstance(p.get('resolved'), str)})
for url in urls:
    if not url.startswith('https://registry.npmjs.org/'):
        raise SystemExit('锁文件含其他来源，请核对后单独处理；未执行该来源')
    subprocess.run(['npm', 'cache', 'add', url, '--cache', str(cache)], check=True)
```

需要网络；`npm ci`在镜像内仍会校验锁文件完整性。基础镜像`node:22-slim`缺失时先获取对应ARM64基础镜像。依赖变化时不沿用旧依赖层的通过结论。

## 5. 导出并生成完整发布目录

只有构建成功后才导出。先防止覆盖已有发布目录：

```sh
test ! -e "deploy/releases/${ENGLISH_RELEASE}"
mkdir -p "deploy/releases/${ENGLISH_RELEASE}"
set -o pipefail
docker save "english-learning:${ENGLISH_RELEASE}" | gzip \
  > "deploy/releases/${ENGLISH_RELEASE}/english-learning-image.tar.gz"
```

下面代码使用**已上线campus版作为脚本结构模板**，但重新生成镜像摘要、音频清单、源文件摘要与新版本守卫。不会读取任何密码。

将整块复制为`python3 - <<'PY' ... PY`执行：

```python
import hashlib, json, os, re, subprocess, tarfile
from pathlib import Path

new = os.environ['ENGLISH_RELEASE']
base = os.environ['ENGLISH_BASE_RELEASE']
for value in (new, base):
    if not re.fullmatch(r'\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*', value):
        raise SystemExit('发布编号不合法')
if new == base:
    raise SystemExit('新版本不能等于当前版本')
root = Path('deploy/releases') / new
archive = root / 'english-learning-image.tar.gz'
template = Path('deploy/releases/20261125-campus')
with tarfile.open(archive, 'r:gz') as tar:
    manifest = json.load(tar.extractfile('manifest.json'))
    if len(manifest) != 1:
        raise SystemExit('归档必须只有一个目标镜像')
    item = manifest[0]
    blob = tar.extractfile(item['Config']).read()
    config = json.loads(blob)
    assert item['RepoTags'] == ['english-learning:' + new]
    assert config['architecture'] == 'arm64' and config['os'] == 'linux'
    config_id = 'sha256:' + hashlib.sha256(blob).hexdigest()
local_layers = json.loads(subprocess.check_output([
    'docker', 'image', 'inspect', 'english-learning:' + new,
    '--format', '{{json .RootFS.Layers}}'], text=True))
assert config['rootfs']['diff_ids'] == local_layers
archive_sha = hashlib.sha256(archive.read_bytes()).hexdigest()
(root / 'image.sha256').write_text(f'{archive_sha}  {archive.name}\n')

compose = (template / 'compose.production.yaml').read_text()
assert compose.count('english-learning:20261125-campus') == 2
(root / 'compose.production.yaml').write_text(
    compose.replace('english-learning:20261125-campus', 'english-learning:' + new))

files = []
for p in sorted(Path('public/audio').rglob('*')):
    if p.is_file() and p.suffix.lower() in {'.m4a', '.mp3', '.wav', '.ogg', '.aac'}:
        files.append([p.relative_to('public/audio').as_posix(),
                      hashlib.sha256(p.read_bytes()).hexdigest()])
assert files
verify = "const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');\n"
verify += 'const files=' + json.dumps(files) + ';\n'
verify += "for(const [name,digest] of files){assert.equal(crypto.createHash('sha256').update(fs.readFileSync('/app/public/audio/'+name)).digest('hex'),digest,name);}\n"
verify += "console.log('Audio verified: '+files.length+' files');\n"
(root / 'verify-audio.cjs').write_text(verify)

script = (template / 'activate-update.sh').read_text()
old_id = 'sha256:045ef6e4dbc7f29acb1859e399ddef1608536abb8bd345eb7194dfacbacf86d0'
guard = 'if [ "$current" != 20261124-course-fix ] && [ "$current" != 20261125-campus ]; then'
assert script.count(guard) == 1 and script.count(old_id) == 2
script = script.replace(guard,
    f'if [ "$current" != {base} ] && [ "$current" != {new} ]; then')
script = script.replace('english-learning:20261125-campus', 'english-learning:' + new)
script = script.replace(old_id, config_id)
script = script.replace('english-learning-campus-image.tar.gz', archive.name)
script = script.replace("printf '%s\\n' '20261125-campus'", "printf '%s\\n' '" + new + "'")
script = script.replace('"release":"20261125-campus"', '"release":"' + new + '"')
script = script.replace('"audioFilesVerified":5135', '"audioFilesVerified":' + str(len(files)))
script = script.replace('.compose-campus-candidate.yaml', '.compose-' + new + '-candidate.yaml')
script = script.replace('compose-before-campus-', 'compose-before-' + new + '-')
script = script.replace('before-campus-', 'before-' + new + '-')
(root / 'activate-update.sh').write_text(script)
(root / 'activate-update.sh').chmod(0o755)

paths = []
for folder in ['src', 'scripts/loaders', 'db/migrations']:
    paths.extend(p for p in Path(folder).rglob('*') if p.is_file())
paths.extend(Path(p) for p in ['Dockerfile', 'package.json', 'package-lock.json',
    'next.config.mjs', 'auth-options.mjs', 'tsconfig.json', '.dockerignore'])
hashes = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)}
(root / 'source-hashes.json').write_text(json.dumps(hashes, indent=2))
(root / 'release-evidence.json').write_text(json.dumps({
    'release': new, 'baseRelease': base, 'status': 'prepared-not-deployed',
    'deployed': False, 'sqlMigration': False,
    'image': {'tag': 'english-learning:' + new, 'archiveConfigId': config_id,
              'architecture': 'arm64'},
    'archive': {'file': archive.name, 'sha256': archive_sha,
                'bytes': archive.stat().st_size},
    'audioFiles': len(files), 'sourceHashesFile': 'source-hashes.json'
}, indent=2))
print(json.dumps({'release': new, 'configId': config_id,
                  'audioFiles': len(files), 'archiveBytes': archive.stat().st_size}))
```

然后检查：

```sh
bash -n "deploy/releases/${ENGLISH_RELEASE}/activate-update.sh"
```

**生成后仍要读一遍新activate脚本**：目标tag、当前/新版本守卫、归档名、配置摘要、最终版本标记必须都正确。这个模板只适用于当前无SQL/数据格式迁移的应用更新；有迁移不能套用。

两个已踩过的坑：

- Docker Desktop显示的index ID可能与NAS Engine `.Id`不同。以上用归档Config摘要验证，不直接比较Desktop `.Id`。
- 历史验证脚本固定核对5135个音频。当前本地目录另有文件，不能固定这个数字；以上按本次实际音频文件生成清单，证据数量也同步更新。

## 6. 在本地Docker生产容器验证本次镜像

### 6.1 准备独立测试配置

已有私密配置通常在`tmp/deployment-smoke/config/production.env`，不要打印或上传它。应包含本地测试数据库连接、认证密钥和本地URL；**不是NAS生产配置**。

- 本地测试`AUTH_PUBLIC_URL`应为`http://localhost:3131`，不是公网HTTPS，否则认证回调/会话会串环境。
- Docker内`DATABASE_URL`主机为Compose服务`database`，不要填`localhost`。
- 若忽略文件丢失，先确认`english-release-check_postgres_data`卷是否存在。有旧卷就找回原测试凭据，不换密码、不清空卷来凑通过。
- 全新测试环境可以生成独立随机测试密码/密钥，保存为600权限文件；首次需要本地迁移。不能拿开发固定密码给NAS用。

根据本次发布compose生成3131版本：

```python
import os
from pathlib import Path
new = os.environ['ENGLISH_RELEASE']
s = (Path('deploy/releases') / new / 'compose.production.yaml').read_text()
assert s.count('127.0.0.1:3130:3000') == 1
Path('tmp/deployment-smoke').mkdir(parents=True, exist_ok=True)
Path('tmp/deployment-smoke/compose.release.yaml').write_text(
    s.replace('127.0.0.1:3130:3000', '127.0.0.1:3131:3000'))
```

只启动测试database/app，不启动tunnel：

```sh
docker compose -p english-release-check \
  --project-directory tmp/deployment-smoke \
  --env-file tmp/deployment-smoke/config/production.env \
  -f tmp/deployment-smoke/compose.release.yaml up -d --wait database app
curl -fsS http://localhost:3131/api/health
```

全新**测试库**需要先运行同一Compose的`run --rm migrate`；既有库不盲目重复执行迁移。NAS本轮无SQL变化，不需要生产migrate。不要`down -v`。

### 6.2 在3131上跑相同流程

```sh
TEST_BASE_URL=http://localhost:3131 node scripts/browser/student-journey.mjs
TEST_BASE_URL=http://localhost:3131 node scripts/browser/student-prototype-states.mjs
TEST_BASE_URL=http://localhost:3131 node scripts/browser/notice-time-course.mjs
TEST_BASE_URL=http://localhost:3131 node scripts/browser/account-entry.mjs
docker exec -i english-release-check-app-1 node \
  < "deploy/releases/${ENGLISH_RELEASE}/verify-audio.cjs"
```

这些脚本以当前UI为准，日后入口有变化要相应维护。必须验证保存失败无奖励、错误保留、求助标记、真实播放结束、刷新续学、身份变化和320px操作。

实际账号验证至少包含：

1. A账号保存一条课程回答，服务端`/api/learning-backup`确有该记录与阶段标记。
2. B账号看不到A记录，使用A的expectedScope写入应被409拒绝。
3. A在只有会话cookie、没有本机学习数据的新上下文中，显式载入备份可恢复回答和活动卡。
4. `Range: bytes=0-127`读取实际音频返回206。

旧`tmp/campus-account-production.mjs`曾做过这组验证，但**仍期待旧校园海报/旧导航**，不能原封不动当作新原型发布证明。根据当前UI维护这条检查，或用浏览器按上述步骤验收，并保留结果。认证429按Retry-After等待，不关掉限流。

首屏资源预算512KiB传输/2MiB解压。旧`check:performance`还含旧入口；本地原型使用的`tmp/student-performance.mjs`若仍存在可参考，但发布证据必须测**本次镜像**，不能用宿主旧`.next`报告顶替。采用Playwright/CDP在3131模拟390/320弱网检查，记录资源总量、构建/镜像来源与限制。不要为了通过放宽预算。

## 7. 通过后才上传：明确文件白名单

发布期间冻结源码；重新核对`source-hashes.json`与当前文件一致、归档SHA一致。记录生产回归范围与结果到本次`release-evidence.json`，尚未上线时`deployed`仍为false。

```sh
ssh -o BatchMode=yes -i ~/.ssh/ugreen_peak_ed25519 \
  peak@192.168.31.48 \
  "mkdir -p /volume1/docker/english-learning/releases/${ENGLISH_RELEASE}"

scp -O -q -i ~/.ssh/ugreen_peak_ed25519 \
  "deploy/releases/${ENGLISH_RELEASE}/english-learning-image.tar.gz" \
  "deploy/releases/${ENGLISH_RELEASE}/image.sha256" \
  "deploy/releases/${ENGLISH_RELEASE}/compose.production.yaml" \
  "deploy/releases/${ENGLISH_RELEASE}/activate-update.sh" \
  "deploy/releases/${ENGLISH_RELEASE}/verify-audio.cjs" \
  "peak@192.168.31.48:/volume1/docker/english-learning/releases/${ENGLISH_RELEASE}/"
```

`ENGLISH_RELEASE`必须已通过上述正则校验。NAS用`scp -O`传统传输；普通SFTP模式曾报remote mkdir不存在，尽管SSH下目录实际存在。不要因此删除目录或改生产权限。

不要上传`.env`、`.env.local`、测试配置、整个工作区或node_modules。

## 8. 自动备份并激活：不用用户手动执行

```sh
python3 deploy/activate-with-local-secret.py --release "$ENGLISH_RELEASE"
```

这个命令会：

1. 用SSH密钥连接NAS，本地密码仅通过stdin送给sudo。
2. 在NAS获取`.release-update.lock`，检查目录/架构/前版本守卫。
3. 核对归档SHA、导入镜像、核对Config摘要。
4. `docker compose ... config --quiet`检查候选配置，避免打印环境秘密。
5. `pg_dump -Fc`备份数据库，验证非空，`pg_restore --list`检查可读；备份当前compose，文件权限600。
6. 只`up --no-deps --wait app`，数据库和tunnel保持运行。
7. 检查NAS健康和全部清单音频；失败自动恢复旧compose并重启旧app。
8. 成功后更新`current-release`，写`activation-result.json`。

日志：本地`tmp/<版本>-activation.log`；NAS `releases/<版本>/activation.log`。

若SSH中断/超时，先查这些日志、当前标记和容器，不盲目重复激活。重复激活可能再次备份/重启；更不能通过重跑旧版本activate脚本实现回退。

## 9. 核对NAS与公网：完成发布的最后一步

```sh
ssh -o BatchMode=yes -i ~/.ssh/ugreen_peak_ed25519 \
  peak@192.168.31.48 \
  "cat /volume1/docker/english-learning/current-release; cat /volume1/docker/english-learning/releases/${ENGLISH_RELEASE}/activation-result.json"
curl -fsS --max-time 15 https://english.ompeak.com/api/health
```

核对实际release、镜像配置摘要、备份文件名/字节、音频数量、健康；不要只凭域名能打开。

当前UI定向公网检查：

```sh
TEST_BASE_URL=https://english.ompeak.com node scripts/browser/student-journey.mjs
TEST_BASE_URL=https://english.ompeak.com node scripts/browser/notice-time-course.mjs
```

这两条在隔离浏览器上下文里验证界面/播放和本机记录，不能替代实际账号同步。还需按第6节用明确的合成测试账号检查公网账号保存、A/B隔离、新本机恢复和音频206。不得触碰真实学生数据。保存各结果为带`public`标识的新证据文件，别让同名输出覆盖唯一的本地生产证据。

`student-prototype-states`会模拟损坏本机数据，默认放在本地生产环境运行，不必把所有测试都搬到公网。根据本轮变化选择公网范围，如实记录。

### 发布结束必须留下

- `release-evidence.json`状态`deployed-public-verified`，真实tag/Config摘要/归档SHA、源摘要、回归范围、激活备份、公网结果。
- 本次发布README、部署记录和当前状态文档。
- 更新`docs/conversation-handoff.md`的线上版本和未发布差异。
- 最后告诉用户“已上线+地址+检查范围”，不要让用户再执行脚本。

## 10. 失败与回退

### 10.1 激活过程中健康/音频失败

模板会恢复备份compose并启动旧app；版本标记在成功验证后才写。核对旧app实际健康、标记和激活日志。若故障发生在更新标记之后，则按下一节回退。

### 10.2 上线后发现业务故障：只回退app，不恢复数据库

当前无SQL/数据格式迁移的前提下，使用**本次activation-result.json里的previousCompose和previousRelease**。不要猜备份文件、不要清空数据库、不要`down -v`，也不要把备份dump直接恢复覆盖学生新记录。

下面是可生成在本次发布目录的`rollback-update.sh`模板，读之前的实际激活结果，不依赖手抄文件名：

```bash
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
```

先`bash -n`，再用`scp -O`只上传这个脚本到本次发布目录。执行时仍由助手经stdin供给sudo，不需要用户输入密码。可使用以下本地Python调用已有安全读取函数：

```python
import importlib.util, os, re, subprocess
from pathlib import Path
new = os.environ['ENGLISH_RELEASE']
assert re.fullmatch(r'\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*', new)
spec = importlib.util.spec_from_file_location('nas_secret', 'deploy/activate-with-local-secret.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
secret = m.read_secret(Path('.env'))
command = ['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8',
           '-i', str(Path.home()/'.ssh/ugreen_peak_ed25519'), 'peak@192.168.31.48',
           f'sudo -S -p "" bash /volume1/docker/english-learning/releases/{new}/rollback-update.sh']
r = subprocess.run(command, input=secret+'\n', text=True,
                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
print(r.stdout.replace(secret, '[REDACTED]'), end='')
raise SystemExit(r.returncode)
```

回退后重新核对NAS标记/旧app健康/公网旧流程，发布证据标为`rolled-back`并记录原因。模板中的rollback脚本尚未在真实NAS执行验证；使用前检查目标NAS的bash/Python工具和所指备份，不能声称已有自动演练证明。

有SQL或不兼容数据迁移时不要使用上述仅回退app方案，需另做兼容性与数据恢复计划。

## 11. 本次工作区需要新窗口特别知道的事项

- 线上最后已知：`20261125-campus`；本地最新为后续主线/焦点原型，尚未部署。
- 旧campus归档不能代表当前src；旧release的source-hashes是历史快照。
- `tmp/`是忽略目录。虽然本机已有缓存、私密测试配置与临时脚本，换机器可能缺失，先检查，不能凭历史结果宣称通过。
- 目前没有一个已完成的“新原型一键发布命令”。执行顺序是本手册的准备→本地生产验证→上传→激活→公网验收。
- 本手册的发布包生成/回退代码经过静态检查；本次未新建镜像、未连接NAS、未更改线上。既有campus版激活链路已实际成功，新的目标版本仍需按流程验证。

## 本文校验记录

2026-11-26：18个Python/shell代码块通过语法检查；发布包生成器在临时目录使用模拟归档执行通过，检查了新tag/版本守卫/Config摘要/归档名/音频计数/最终版本标记，并对生成的激活脚本再次bash -n。没有调用真实Docker构建、NAS、sudo或凭据。回退模板只做静态检查，未做真实回退演练。
