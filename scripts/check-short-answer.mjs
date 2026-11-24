import assert from 'node:assert/strict';
import fs from 'node:fs';
const content=JSON.parse(fs.readFileSync(new URL('../src/modules/learning/short-answer-content.json',import.meta.url),'utf8'));
const normalize=value=>value.trim().toLowerCase().replace(/[.!?。！？]+$/u,'').trim().replace(/\s+/g,' ');
assert.equal(content.tasks.length,5);
assert.equal(new Set(content.tasks.map(task=>task.id)).size,content.tasks.length);
for(const task of content.tasks) {
 assert.equal(task.questions.length,3);assert.equal(task.sentences.length,4);
 assert.ok(task.sentences.every(sentence=>sentence.en && sentence.zh));
 assert.ok(task.glossary.every(word=>word.en && word.zh));
 assert.equal(new Set(task.questions.map(question=>question.id)).size,3);
 for(const question of task.questions) {
  assert.ok(question.question && question.translation && question.explanation);
  assert.ok(task.sentences[question.evidenceSentence]);
  const evidence=question.evidenceSentences ?? [question.evidenceSentence];
  assert.ok(evidence.length && evidence.includes(question.evidenceSentence),'Invalid short answer evidence');
  assert.equal(new Set(evidence).size,evidence.length);
  assert.ok(evidence.every(index=>Number.isInteger(index)&&index>=0&&index<task.sentences.length),'Invalid short answer evidence');

  assert.ok(question.answers.map(normalize).includes(normalize(question.modelAnswer)));
  assert.ok(question.answers.every(answer=>answer.trim()));
  assert.equal(new Set(question.answers.map(normalize)).size,question.answers.length);
 }
}
console.log(`简答资源检查通过：${content.tasks.length}篇原创短文、${content.tasks.reduce((sum,task)=>sum+task.questions.length,0)}题、中文帮助、参考事实、多句依据和答案变体。`);
