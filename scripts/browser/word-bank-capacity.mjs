import assert from 'node:assert/strict';
import fs from 'node:fs';
import {request} from 'playwright';
const base=process.env.TEST_BASE_URL || 'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('容量备份检查仅限本机');
const {entries}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const at=Date.now()-1000,day=86400000;
const state={version:1,entries:Object.fromEntries(entries.map((entry,index)=>[entry.id,[at,at+day,1,1,[[`11111111-1111-1111-1111-${String(index).padStart(12,'0')}`,at-1000,0,1,0],[`22222222-2222-2222-2222-${String(index).padStart(12,'0')}`,at,1,1,0]]]])),days:Array.from({length:4000},(_,index)=>new Date(at-index*day).toISOString().slice(0,10))};
const raw=JSON.stringify(state);assert.ok(raw.length<400000);
const client=await request.newContext({baseURL:base});
try{
 const initial=await(await client.get('/api/learning-backup')).json();
 const saved=await client.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:initial.revision,expectedScope:initial.scope,data:{'english-wordbank-v1':raw}}});
 assert.ok(saved.ok(),await saved.text());
 const server=await(await client.get('/api/learning-backup')).json();
 assert.equal(server.data['english-wordbank-v1'],raw);
 const restored=JSON.parse(server.data['english-wordbank-v1']);
 assert.equal(Object.keys(restored.entries).length,entries.length);assert.equal(restored.days.length,4000);
 const tooManyDays={...state,days:[...state.days,new Date(at+day).toISOString().slice(0,10)]};
 const rejected=await client.put('/api/learning-backup',{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-wordbank-v1':JSON.stringify(tooManyDays)}}});
 assert.equal(rejected.status(),400);
 const after=await(await client.get('/api/learning-backup')).json();assert.equal(after.revision,server.revision);assert.equal(after.data['english-wordbank-v1'],raw);
 console.log(`词卡容量备份通过：${entries.length}张卡、每卡两次UUID复测、4000学习日实际服务端保存恢复；超上限拒绝且原修订保留。此为构造数据。`);
}finally{await client.dispose();}
