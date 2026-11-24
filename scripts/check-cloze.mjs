import assert from 'node:assert/strict';
import fs from 'node:fs';
const load = name => JSON.parse(fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
const content = load('src/modules/learning/cloze-content.json');
const bank = load('src/modules/learning/word-bank-content.json').entries;
const ids = new Set(), blanks = new Set(), modes = new Set();
const normalize = value => value.trim().toLowerCase();
assert.equal(content.version, 1); assert.equal(content.reviewStatus, 'teaching-review-pending');
for (const text of content.texts) {
 assert.ok(text.id && !ids.has(text.id)); ids.add(text.id);
 assert.ok(text.title && text.titleTranslation && ['word-pool', 'initial-letter'].includes(text.mode));
 modes.add(text.mode);
 assert.equal(text.blanks.length, 4); assert.ok(text.sentences.length && text.glossary.length);
 const markers = text.sentences.flatMap(sentence => {
  assert.ok(sentence.en && sentence.zh);
  return [...sentence.en.matchAll(/\{\{([^}]+)\}\}/g)].map(match => match[1]);
 });
 assert.equal(markers.length, text.blanks.length, "Cloze marker count mismatch"); assert.equal(new Set(markers).size, markers.length);
 assert.equal(new Set(text.wordPool.map(word => normalize(word.en))).size, text.wordPool.length);
 assert.ok([...text.wordPool, ...text.glossary].every(word => word.en && word.zh));
 if (text.mode === 'word-pool') assert.equal(text.wordPool.length, text.blanks.length + 1); else assert.equal(text.wordPool.length, 0);
 const answers = [];
 for (const blank of text.blanks) {
  assert.ok(blank.id && !blanks.has(blank.id)); blanks.add(blank.id);
  assert.ok(markers.includes(blank.id));
  assert.ok(Number.isInteger(blank.evidenceSentence) && text.sentences[blank.evidenceSentence]?.en.includes(`{{${blank.id}}}`), `Invalid cloze evidence: ${blank.id}`);
  assert.ok(blank.explanation && blank.answers.length && blank.answers.every(answer => /^[a-z]+$/i.test(answer)));
  assert.equal(new Set(blank.answers.map(normalize)).size, blank.answers.length);
  assert.ok(blank.answers.includes(blank.modelAnswer));
  assert.ok(bank.some(entry => entry.id === blank.sourceEntryId && entry.term === blank.modelAnswer));
  if (text.mode === 'word-pool') assert.ok(!blank.initial && blank.answers.every(answer => text.wordPool.some(word => word.en === answer)));
  else assert.ok(/^[a-z]$/.test(blank.initial) && blank.answers.every(answer => normalize(answer).startsWith(blank.initial)));
  answers.push(blank.modelAnswer);
 }
 assert.equal(new Set(answers).size, answers.length, 'Cloze canonical answers should not repeat in the same text');
}
assert.deepEqual(modes, new Set(["word-pool", "initial-letter"]), "语篇词汇需同时提供选词和首字母两种练习");
console.log(`语篇词汇资源通过：${ids.size}篇、${blanks.size}空、词池/首字母、词卡来源、唯一标记与原句依据。`);
