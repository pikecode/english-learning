import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=file=>JSON.parse(fs.readFileSync(new URL('../src/modules/learning/'+file,import.meta.url),'utf8'));
const content=read('word-form-content.json'), bank=read('word-bank-content.json').entries;
assert.equal(content.reviewStatus,'teaching-review-pending');
assert.ok(content.tasks.length>0);
assert.equal(new Set(content.tasks.map(t=>t.id)).size,content.tasks.length);
for(const task of content.tasks){
 assert.ok(['number','pronoun','building','comparison','verb'].includes(task.category));
 assert.equal(task.template.split('____').length,2);
 assert.equal(bank.find(entry=>entry.id===task.sourceEntryId)?.term,task.baseWord);
 assert.ok(task.answers.includes(task.modelAnswer));
 assert.ok(task.answers.every(answer=>/^[a-z]+$/i.test(answer)));
 assert.ok(task.translation&&task.explanation&&task.baseMeaning);
 assert.ok(['foundation','context-check'].includes(task.stage));
 if(task.stage==='context-check'){
  const related=content.tasks.find(item=>item.id===task.relatedTaskId);
  assert.ok(related&&related.stage==='foundation','Invalid word form relation');
  assert.equal(related.baseWord,task.baseWord);assert.equal(related.category,task.category);
  assert.notEqual(related.template,task.template,'Repeated word form context');
 }

}
console.log(`词形资源检查通过：${content.tasks.length}道原创任务，给定词来源、唯一标识、空位和参考形式有效，仍待教学审核。`);
