"""Download the pinned authoring dictionary and license; verify Git object and SHA-256."""
import hashlib
import json
import urllib.request
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
metadata = json.loads((ROOT / 'resources/reference/ecdict/source.json').read_text())
for name, item in metadata['files'].items():
    target = ROOT / item['path']
    def valid():
        if not target.exists():
            return False
        data = target.read_bytes()
        git_hash = hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
        return git_hash == item['gitBlob'] and hashlib.sha256(data).hexdigest() == item['sha256']
    if not valid():
        target.parent.mkdir(parents=True, exist_ok=True)
        pending = target.with_suffix(target.suffix + '.download')
        with urllib.request.urlopen(item['url'], timeout=45) as response, pending.open('wb') as stream:
            while chunk := response.read(1024 * 1024):
                stream.write(chunk)
        data = pending.read_bytes()
        git_hash = hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
        if git_hash != item['gitBlob'] or hashlib.sha256(data).hexdigest() != item['sha256']:
            raise ValueError(f'Pinned resource digest mismatch: {name}')
        pending.replace(target)
    print(f'{name}: verified')
