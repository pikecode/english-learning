import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { audioFingerprint, audioDigest } from './lib/audio-manifest.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const content = JSON.parse(fs.readFileSync(path.join(root, 'src/modules/learning/listening-notices.json'), 'utf8'));
if (content.audio.generator === "voicebox") {
  const result=spawnSync(process.execPath,[path.join(root,"scripts/voicebox-audio-command.mjs")],{cwd:root,stdio:"inherit"});
  if(result.error)throw result.error;
  process.exit(result.status??1);
}
if (process.platform !== 'darwin') throw Error('本地合成需要macOS的say与afconvert');
const manifestFile = path.join(root, 'resources/generated/listening-audio-manifest.json');
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : { version: 1, files: {} };
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'english-listening-'));
let generated = 0, existing = 0;
try {
 for (const text of content.texts) {
  if (!/^[a-z][a-z0-9-]+$/.test(text.id)) throw Error('Invalid listening ID');
  const key = `listening-notices/${text.id}.m4a`, output = path.join(root, 'public/audio', key);
  const fingerprint = audioFingerprint(text.sentence, content.audio);
  if (!process.argv.includes('--force') && fs.existsSync(output) && manifest.files[key]?.fingerprint === fingerprint && manifest.files[key]?.digest === audioDigest(fs.readFileSync(output))) { existing++; continue; }
  const source = path.join(temporary, 'source.aiff'), encoded = path.join(temporary, 'encoded.m4a');
  fs.rmSync(source, { force: true }); fs.rmSync(encoded, { force: true });
  for (const [command, args] of [['say', ['-v', content.audio.voice, '-r', String(content.audio.rate), '-o', source, text.sentence]], ['afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', source, encoded]]]) {
   const result = spawnSync(command, args, { encoding: 'utf8' });
   if (result.status !== 0) throw Error(`${command}: ${result.stderr || result.error}`);
  }
  fs.mkdirSync(path.dirname(output), { recursive: true }); fs.copyFileSync(encoded, output);
  manifest.files[key] = { fingerprint, digest: audioDigest(fs.readFileSync(output)), generatedAt: new Date().toISOString() }; generated++;
 }
 fs.mkdirSync(path.dirname(manifestFile), { recursive: true });
 fs.writeFileSync(`${manifestFile}.pending`, JSON.stringify(manifest, null, 2) + '\n'); fs.renameSync(`${manifestFile}.pending`, manifestFile);
 console.log(`通知音频新增${generated}段，复用${existing}段。`);
} finally { fs.rmSync(temporary, { recursive: true, force: true }); }
