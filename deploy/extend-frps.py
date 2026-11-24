from pathlib import Path
import os, shutil, subprocess, tomllib
path=Path('/etc/frp-nas/frps.toml')
original=path.read_text()
data=tomllib.loads(original)
assert data.get('bindPort')==7000 and data.get('proxyBindAddr')=='127.0.0.1'
allowed=any(item.get('single')==19870 or item.get('start',99999)<=19870<=item.get('end',-1) for item in data.get('allowPorts',[]))
if allowed:
    print('English tunnel port is already allowed; no restart required.')
else:
    backup=Path('/etc/frp-nas/frps.toml.before-english-20261122')
    if backup.exists():raise SystemExit('Existing backup found; inspect before replacing.')
    start=original.index('[', original.index('allowPorts'))
    end=original.index(']',start)
    contents=original[start+1:end].rstrip()
    changed=original[:start+1]+contents+(', ' if contents and not contents.endswith(',') else ' ')+'{ single = 19870 }'+original[end:]
    assert any(item.get('single')==19870 for item in tomllib.loads(changed)['allowPorts'])
    candidate=Path('/etc/frp-nas/frps.english-candidate.toml')
    candidate.write_text(changed)
    st=path.stat();os.chmod(candidate,st.st_mode);os.chown(candidate,st.st_uid,st.st_gid)
    check=subprocess.run(['/usr/local/lib/frp-nas/frps','verify','-c',str(candidate)],capture_output=True)
    if check.returncode:raise SystemExit('Candidate verification failed; original config retained.')
    shutil.copy2(path,backup)
    os.replace(candidate,path)
    try:
        subprocess.run(['systemctl','restart','frps-nas'],check=True)
        subprocess.run(['systemctl','is-active','--quiet','frps-nas'],check=True)
    except BaseException:
        shutil.copy2(backup,path)
        subprocess.run(['systemctl','restart','frps-nas'],check=True)
        raise
    print('English port added; original config backed up and frps is active.')
