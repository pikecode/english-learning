import assert from 'node:assert/strict';
import fs from 'node:fs';
const content=JSON.parse(fs.readFileSync(new URL('../src/modules/learning/oral-response-content.json',import.meta.url),'utf8'));
assert.equal(content.reviewStatus,'teaching-review-pending');assert.ok(content.tasks.length>0);assert.equal(new Set(content.tasks.map(task=>task.id)).size,content.tasks.length);
for(const task of content.tasks){for(const key of ['id','title','context','question','translation','model','modelTranslation'])assert.ok(typeof task[key]==='string'&&task[key].trim());assert.equal(task.checklist.length,3);assert.ok(task.checklist.every(value=>typeof value==='string'&&value.trim()));assert.ok(task.frames.length&&task.frames.every(frame=>frame.en&&frame.zh));}
console.log(`Oral response content passed: ${content.tasks.length} original self-reported practice scenarios; teaching review pending, no automatic scoring.`);
