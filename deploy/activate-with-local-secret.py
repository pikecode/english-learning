#!/usr/bin/env python3
"""Activate an explicitly requested NAS release using a local, ignored credential file."""
import argparse
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def read_secret(source):
    source.chmod(0o600)
    lines = [line.strip() for line in source.read_text().splitlines()
             if line.strip() and not line.lstrip().startswith('#')]
    values = {}
    for line in lines:
        if '=' not in line:
            continue
        key, value = line.removeprefix('export ').split('=', 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
            value = value[1:-1]
        values[key.strip().upper()] = value
    secret = next((values[key] for key in (
        'NAS_SUDO_PASSWORD', 'NAS_PASSWORD', 'SSH_PASSWORD', 'SUDO_PASSWORD', 'PASSWORD'
    ) if values.get(key)), None)
    if secret is None and len(lines) == 1 and not values:
        secret = lines[0]
    if not secret or '\n' in secret or '\r' in secret:
        raise ValueError('未找到可用的单行密码；未执行激活。')
    return secret


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--release', required=True, help='Release folder, e.g. 20261124-course')
    parser.add_argument('--secret-file', type=Path, default=ROOT / '.env')
    parser.add_argument('--host', default='192.168.31.46', help='NAS host IP')
    parser.add_argument('--host-key-alias', default='192.168.31.48', help='Pinned known_hosts alias for strict host key verification')
    args = parser.parse_args()
    if not re.fullmatch(r'[0-9]{8}-[a-z0-9]+(?:-[a-z0-9]+)*', args.release):
        parser.error('Invalid release folder name')
    secret = read_secret(args.secret_file)
    command = [
        'ssh', '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10',
        '-o', 'StrictHostKeyChecking=yes', '-o', f'HostKeyAlias={args.host_key_alias}',
        '-i', str(Path.home() / '.ssh/ugreen_peak_ed25519'),
        f'peak@{args.host}',
        f'sudo -S -p "" bash /volume1/docker/english-learning/releases/{args.release}/activate-update.sh',
    ]
    result = subprocess.run(command, input=secret + '\n', text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    output = result.stdout.replace(secret, '[REDACTED]')
    log = ROOT / 'tmp' / f'{args.release}-activation.log'
    log.parent.mkdir(exist_ok=True)
    log.touch(mode=0o600, exist_ok=True)
    log.chmod(0o600)
    log.write_text(output)
    print(output, end='')
    return result.returncode


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError):
        sys.exit('无法读取本地凭据或执行激活；未显示凭据内容。')
