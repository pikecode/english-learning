import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateParkReadingMap} from './lib/validate-reading-map.mjs';
const content = JSON.parse(fs.readFileSync(new URL('../src/modules/learning/reading-text-content.json', import.meta.url), 'utf8'));
const skills = new Set(['detail', 'main-idea', 'reference', 'vocabulary', 'inference', 'integration']);
const words = value => (value.toLowerCase().match(/[a-z0-9]+/g) ?? []).join(' ');
assert.equal(content.version, 1);
assert.equal(content.reviewStatus, 'teaching-review-pending');
assert.ok(content.texts.length > 0);
const ids = new Set(), questionIds = new Set(), coveredSkills = new Set();
for (const text of content.texts) {
  assert.ok(text.id && !ids.has(text.id)); ids.add(text.id);
  assert.ok(text.title && text.titleTranslation && ['story', 'notice', 'report', 'poster', 'map'].includes(text.genre));
  assert.ok(text.sentences.length && text.questions.length && text.glossary.length);
  for (const sentence of text.sentences) {
    assert.ok(sentence.en.trim() && sentence.zh.trim());
    assert.ok(sentence.chunks.length && sentence.chunks.every(chunk => chunk.en.trim() && chunk.zh.trim()));
    assert.equal(words(sentence.chunks.map(chunk => chunk.en).join(' ')), words(sentence.en), `Incomplete reading chunks: ${text.id}/${sentence.en}`);
  }
  if (text.genre === 'map') {
    assert.equal(text.id,'park-route-visit');
    const map=text.routeMap;assert.ok(map && map.diagram.notToScale);
    validateParkReadingMap({...map,questions:text.questions});
    const nodes=new Map(map.diagram.nodes.map(node=>[node.id,node]));
    for(const node of nodes.values())assert.ok(Number.isFinite(node.x)&&Number.isFinite(node.y)&&node.x>=40&&node.x<=240&&node.y>=30&&node.y<=190);
    for(const edge of map.diagram.edges)assert.equal(text.sentences[edge.evidenceSentence]?.en,nodes.get(edge.from).label+' to '+nodes.get(edge.to).label+': '+edge.minutes+' minutes on foot.','Reading map fact mismatch');
    for(const place of map.places)assert.equal(text.sentences[place.evidenceSentence]?.en,nodes.get(place.nodeId).label+': open '+place.opens+'–'+place.closes+(place.lastEntry?'; last entry '+place.lastEntry:'')+'.','Reading map fact mismatch');
    assert.ok(map.noteSentences.every(index=>Number.isInteger(index)&&index>=0&&index<text.sentences.length));
    for(const closure of map.diagram.closures){const edge=map.diagram.edges.find(edge=>edge.id===closure.edgeId);assert.ok(text.sentences[closure.evidenceSentence]?.en.includes(nodes.get(edge.from).label+'–'+nodes.get(edge.to).label+' path closes at '+closure.fromTime));}
    const byId=suffix=>text.questions.find(question=>question.id.endsWith(suffix));
    for(const index of [0,1,2,3,4,8])assert.ok(byId('morning-route').evidence.includes(index));
    for(const index of [2,3,8])assert.ok(byId('after-closure').evidence.includes(index));
    assert.ok(byId('last-entry').evidence.includes(4));
  }
  const body = words(text.sentences.map(sentence => sentence.en).join(' '));
  for (const word of text.glossary) assert.ok(word.en.trim() && word.zh.trim() && (` ${body} `).includes(` ${words(word.en)} `), `Reading glossary not in text: ${text.id}/${word.en}`);
  for (const question of text.questions) {
    assert.ok(question.id && !questionIds.has(question.id)); questionIds.add(question.id);
    coveredSkills.add(question.skill);
    assert.ok(skills.has(question.skill) && question.question && question.translation && question.explanation && question.success);
    assert.equal(question.choices.length, 3);
    assert.equal(new Set(question.choices).size, 3);
    assert.ok(question.choices.every(choice => choice.trim()));
    assert.equal(question.choiceTranslations.length, question.choices.length);
    assert.ok(question.choiceTranslations.every(translation => translation.trim()));
    assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.choices.length);
    assert.ok(question.evidence.length && new Set(question.evidence).size === question.evidence.length);
    assert.ok(question.evidence.every(index => Number.isInteger(index) && index >= 0 && index < text.sentences.length), `Invalid reading evidence: ${question.id}`);
  }
}
assert.deepEqual(coveredSkills, skills, '阅读目标覆盖应包含六类能力');
console.log(`阅读资源检查通过：${ids.size}篇原创语篇、${questionIds.size}题、六类目标、逐句中文与分块、选项翻译和原文依据。`);
