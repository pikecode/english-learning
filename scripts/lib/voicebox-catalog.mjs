import fs from 'node:fs';import path from 'node:path';import {stripTypeScriptTypes} from 'node:module';import {createHash} from 'node:crypto';
export async function collectAudioCatalog(root){
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const sources=['src/modules/learning/word-bank-content.json','src/modules/learning/passage-expansion.json','src/modules/learning/passages.ts','src/modules/learning/listening-notices.json'];
const word=JSON.parse(read(sources[0])),expanded=JSON.parse(read(sources[1])),listening=JSON.parse(read(sources[3]));
let code=stripTypeScriptTypes(read(sources[2]));code=code.replace('import expansion from "./passage-expansion.json";',`const expansion=${JSON.stringify(expanded)};`);const {passages}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const expandedIds=new Set(expanded.passages.map(p=>p.id)),jobs=[];
for(const entry of word.entries){jobs.push({key:`word-bank/${entry.id}/word.m4a`,text:entry.term,scope:'word-bank'});entry.sentences.forEach((s,i)=>jobs.push({key:`word-bank/${entry.id}/sentence-${i}.m4a`,text:s.en,scope:'word-bank'}));}
for(const p of passages){p.sentences.forEach((s,i)=>jobs.push({key:`${p.id}/sentence-${i}.m4a`,text:s.en,scope:expandedIds.has(p.id)?'passage':'base-passage'}));p.words.forEach((w,i)=>jobs.push({key:`${p.id}/word-${i}.m4a`,text:w.word,scope:expandedIds.has(p.id)?'passage':'base-passage'}));}
for(const t of listening.texts)jobs.push({key:`listening-notices/${t.id}.m4a`,text:t.sentence,scope:'listening'});
if(new Set(jobs.map(j=>j.key)).size!==jobs.length)throw Error('Duplicate audio path');for(const j of jobs)if(!fs.existsSync(path.join(root,'public/audio',j.key)))throw Error('Missing original '+j.key);

return {version:1,sourceHashes:Object.fromEntries(sources.map(f=>[f,createHash('sha256').update(read(f)).digest('hex')])),jobs};
}
