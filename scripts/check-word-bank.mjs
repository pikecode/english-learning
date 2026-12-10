import assert from 'node:assert/strict';
import fs from 'node:fs';
import { audioFingerprint, audioDigest } from './lib/audio-manifest.mjs';
const resource = file => new URL(`../${file}`, import.meta.url);
const load = file => JSON.parse(fs.readFileSync(resource(file),'utf8'));
const content=load('src/modules/learning/word-bank-content.json');
const manifest=load('resources/generated/word-bank-audio-manifest.json');
assert.equal(content.entries.length,content.entryCount);
assert.equal(new Set(content.entries.map(entry=>entry.id)).size,content.entries.length);
assert.ok(content.entries.every(entry => entry.meaning.trim().length > 0));
const main = load('resources/reviewed/curriculum-vocabulary-index.json').entries;
const supplements = load('resources/reviewed/curriculum-vocabulary-supplements.json');
const calendar = supplements.calendar;
for(const entry of content.entries) {
 const source = [...main, ...calendar].find(item=>item.id === entry.sourceEntryId);
 assert.ok(source, `missing source ${entry.id}`);
 assert.ok((source.forms ?? [source.name ?? source.word ?? source.english]).includes(entry.term), `source term ${entry.term}`);
 assert.ok(entry.acceptedSpellings.includes(entry.term));
 assert.equal(new Set(entry.acceptedSpellings).size,entry.acceptedSpellings.length);
 assert.ok(entry.acceptedSpellings.every(spelling => (source.forms ?? [source.word]).includes(spelling)));
 assert.equal(entry.foundation, Boolean(source.level2Marker || calendar.some(item=>item.id === source.id)));
 assert.equal(entry.id,entry.sourceEntryId);
 assert.ok(!entry.caseSensitive || (entry.capitalizationNote && entry.caseInstruction));
 assert.ok(!entry.caseSensitive || !entry.caseInstruction.includes(entry.term), `spelling instruction reveals answer ${entry.term}`);
 assert.equal(entry.sentences.length,2);
 assert.ok(entry.sentences.some(sentence => new RegExp(`(?<![A-Za-z0-9_])${entry.term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(?![A-Za-z0-9_])`,"i").test(sentence.en)), `target word absent ${entry.term}`);
 for(const sentence of entry.sentences) {
  assert.ok(sentence.zh && sentence.chunks.every(chunk=>chunk.en && chunk.zh));
  assert.equal(sentence.chunks.map(chunk=>chunk.en).join(' ').replace(/[.!?]/g,''),sentence.en.replace(/[.!?]/g,''));
 }
 for(const [file,text] of [['word.m4a',entry.term],...entry.sentences.map((sentence,index)=>[`sentence-${index}.m4a`,sentence.en])]) {
  const key=`word-bank/${entry.id}/${file}`;
  assert.equal(manifest.files[key].fingerprint,audioFingerprint(text,content.audio));
  assert.equal(manifest.files[key].digest,audioDigest(fs.readFileSync(resource(`public/audio/${key}`))));
 }
}
const published=new Set(content.entries.map(entry=>entry.sourceEntryId));
for(const entry of main) assert.ok(published.has(entry.id), `missing main source ${entry.id}`);
for(const entry of main.filter(entry=>entry.level2Marker)) assert.ok(published.has(entry.id), `missing foundation source ${entry.headword}`);
const expansion = load('src/modules/learning/passage-expansion.json');
for (const link of expansion.wordBankLinks) {
 const passage = expansion.passages.find(item => item.id === link.passageId);
 assert.ok(passage);
 assert.equal(new Set(link.entryIds).size, link.entryIds.length);
 for (const id of link.entryIds) {
  const entry = content.entries.find(item => item.id === id);
  assert.ok(entry, `linked word ${id}`);
  assert.ok(passage.words.some(word => word.word === entry.term));
 }
}
const index=load('src/modules/learning/word-bank-index.json');
assert.equal(index.scope, content.scope, 'word-bank-index scope mismatch');
assert.equal(index.entryCount, content.entryCount, 'word-bank-index count mismatch');
assert.deepEqual(
 index.entries,
 content.entries.map(entry => [entry.id, entry.term, entry.foundation ? 1 : 0]),
 'word-bank-index entries out of sync with word-bank-content.json'
);
const chunkSize = 100;
const expectedChunks = Math.ceil(content.entries.length / chunkSize);
const reconstructed = [];
for (let i = 0; i < expectedChunks; i++) {
 const shard = load(`public/data/word-bank/chunk-${String(i).padStart(2, '0')}.json`);
 reconstructed.push(...shard);
}
assert.equal(reconstructed.length, content.entries.length, 'word-bank shards length mismatch');
for (let i = 0; i < content.entries.length; i++) {
 assert.equal(reconstructed[i].id, content.entries[i].id, `word-bank shard mismatch at ${i}`);
 assert.equal(reconstructed[i].term, content.entries[i].term, `word-bank shard term mismatch at ${i}`);
}
const catalog = load('public/data/word-bank/catalog.json');
assert.deepEqual(catalog.groups, [...new Set(content.entries.map(e => e.group))], 'word-bank catalog groups mismatch');
assert.deepEqual(
 catalog.entries,
 content.entries.map(e => [e.id, e.term, e.meaning, e.group]),
 'word-bank catalog entries mismatch'
);
console.log(`词卡资源检查通过：${content.entries.length}词、双句例句、分块完整、音频内容与文件指纹。`);
