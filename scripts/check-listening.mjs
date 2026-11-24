import assert from 'node:assert/strict';
import fs from 'node:fs';
import { audioFingerprint, audioDigest } from './lib/audio-manifest.mjs';
const read = file => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const content = read('src/modules/learning/listening-notices.json');
const manifest = read('resources/generated/listening-audio-manifest.json');
const normalize = value => value.trim().toLowerCase().replace(/[.!?。！？]+$/u, '').trim().replace(/\s+/g, ' ');
assert.equal(content.version, 1); assert.equal(content.reviewStatus, 'teaching-review-pending');
const ids = new Set(), questionIds = new Set();
for (const text of content.texts) {
 assert.ok(/^[a-z][a-z0-9-]+$/.test(text.id) && !ids.has(text.id)); ids.add(text.id);
 assert.ok(text.title && text.sentence && text.translation && text.glossary.length);
 assert.equal(text.questions.length, 3);
 assert.ok(text.sentence.split(/\s+/).length <= 100, "Starter listening notices must stay short");
 for (const word of text.glossary) assert.ok(word.en && word.zh && normalize(text.sentence).includes(normalize(word.en)));
 for (const question of text.questions) {
  assert.ok(question.id && !questionIds.has(question.id)); questionIds.add(question.id);
  assert.equal(question.template.split('____').length, 2);
  assert.ok(question.translation && question.explanation && question.evidence && text.sentence.includes(question.evidence), `Listening evidence invalid: ${question.id}`);
  assert.ok(question.answers.length && question.answers.every(answer => answer.trim()));
  assert.equal(new Set(question.answers.map(normalize)).size, question.answers.length);
  assert.ok(question.answers.map(normalize).includes(normalize(question.modelAnswer)));
  assert.ok(normalize(question.evidence).includes(normalize(question.modelAnswer)));
 }
 const key = `listening-notices/${text.id}.m4a`;
 assert.equal(manifest.files[key]?.fingerprint, audioFingerprint(text.sentence, content.audio), `Listening audio text expired: ${text.id}`);
 assert.equal(manifest.files[key]?.digest, audioDigest(fs.readFileSync(new URL(`../public/audio/${key}`, import.meta.url))), `Listening audio digest invalid: ${text.id}`);
}
console.log(`通知听记资源通过：${ids.size}段、${questionIds.size}项信息、参考变体、原文依据与音频指纹。`);
