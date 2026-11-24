import assert from 'node:assert/strict';
import fs from 'node:fs';
import {request} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('Evidence backup check requires a local test server');
const {valid,capacity,confidence}=JSON.parse(fs.readFileSync('tmp/browser/question-evidence-fixtures.json','utf8'));
const context=await request.newContext({baseURL:base});
try{
 const initialResponse=await context.get('/api/learning-backup');assert.ok(initialResponse.ok(),await initialResponse.text());const initial=await initialResponse.json();
 const data={'english-learning-v1':JSON.stringify(capacity)};
 const saved=await context.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:initial.revision,expectedScope:initial.scope,data}});assert.ok(saved.ok(),await saved.text());
 const restored=await(await context.get('/api/learning-backup')).json();assert.deepEqual(JSON.parse(restored.data['english-learning-v1']),capacity);
 const invalid=[];
 for(const mutate of [value=>{value.questionVersions=null;},value=>{value.attempts[0].responses[0][2]=99;},value=>{value.attempts[0].correct=0;},value=>{Object.values(value.questionVersions)[0].question.prompt+=' altered';},value=>{Object.values(value.questionVersions)[0].question.futureField=true;}]){const value=structuredClone(valid);mutate(value);invalid.push(value);}
 for(const value of invalid){const rejected=await context.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:restored.revision,expectedScope:restored.scope,data:{'english-learning-v1':JSON.stringify(value)}}});assert.equal(rejected.status(),400);}
 const after=await(await context.get('/api/learning-backup')).json();assert.equal(after.revision,restored.revision);assert.deepEqual(after.data,restored.data);
 const withConfidence=await context.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:after.revision,expectedScope:after.scope,data:{'english-learning-v1':JSON.stringify(confidence.capacity)}}});assert.ok(withConfidence.ok(),await withConfidence.text());
 const confidenceRestored=await(await context.get('/api/learning-backup')).json();assert.deepEqual(JSON.parse(confidenceRestored.data['english-learning-v1']),confidence.capacity);
 for(const value of confidence.invalid){const response=await context.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:confidenceRestored.revision,expectedScope:confidenceRestored.scope,data:{'english-learning-v1':JSON.stringify(value)}}});assert.equal(response.status(),400);}
 const unchanged=await(await context.get('/api/learning-backup')).json();assert.equal(unchanged.revision,confidenceRestored.revision);assert.deepEqual(unchanged.data,confidenceRestored.data);
 console.log(`逐题备份接口通过：${Object.keys(capacity.questionVersions).length}个历史版本、365次构造专项实际保存恢复；无效版本/选择/分数拒绝且原修订与数据不变。不是学生实测数据。`);
 console.log(`回顾自评接口通过：${confidence.capacity.reviewConfidence.length}项构造自评随365次专项实际保存恢复；${confidence.invalid.length}类非法自评拒绝且原修订与数据不变。`);
}finally{await context.dispose();}
