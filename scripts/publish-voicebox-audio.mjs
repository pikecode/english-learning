import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {audioFingerprint,audioDigest} from './lib/audio-manifest.mjs';
const folder='tmp/voicebox-batch',catalog=JSON.parse(fs.readFileSync(folder+'/catalog.json','utf8')),recipe=JSON.parse(fs.readFileSync(folder+'/recipe.json','utf8')),index=new Map();
for(const line of fs.readFileSync(folder+'/generated.jsonl','utf8').trim().split('\n')){const row=JSON.parse(line);index.set(row.fingerprint,row);}
for(const[file,hash]of Object.entries(catalog.sourceHashes))assert.equal(audioDigest(fs.readFileSync(file)),hash,`Source changed: ${file}`);
const grouped={ 'word-bank':{},passage:{},'base-passage':{},listening:{} },files={};
for(const job of catalog.jobs){const fingerprint=audioFingerprint(job.text,recipe),record=index.get(fingerprint);assert.ok(record,`Missing ${job.key}`);assert.equal(record.text,job.text);assert.equal(audioDigest(fs.readFileSync(record.cacheFile)),record.digest,job.key);assert.ok(record.seconds>.1);const row={fingerprint,digest:record.digest,text:job.text,seconds:record.seconds,generator:'voicebox',voice:'af_heart'};files[job.key]=row;grouped[job.scope][job.key]=row;}
assert.equal(Object.keys(files).length,5135);
const stamp=new Date().toISOString().replace(/[:.]/g,'-'),stage=folder+'/publish-'+stamp,backup=folder+'/backup-'+stamp;fs.mkdirSync(stage);fs.mkdirSync(backup);
// Stage the complete directory first, including preview and unrelated legacy files.
fs.cpSync('public/audio',stage+'/audio',{recursive:true});
fs.writeFileSync(stage+'/audio/manifest.json',JSON.stringify({source:'Voicebox local Kokoro backend',voice:'af_heart',recipe,reviewStatus:'pending-human-teaching-review',purpose:'English learning static audio'},null,2)+'\n');
for(const job of catalog.jobs){const row=index.get(audioFingerprint(job.text,recipe)),output=stage+'/audio/'+job.key;fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(row.cacheFile,output);}
const configs=['src/modules/learning/word-bank-content.json','src/modules/learning/passage-expansion.json','src/modules/learning/listening-notices.json'];const manifests=['resources/generated/word-bank-audio-manifest.json','resources/generated/passage-audio-manifest.json','resources/generated/listening-audio-manifest.json'];
for(const file of [...configs,...manifests]){fs.mkdirSync(backup+'/'+path.dirname(file),{recursive:true});fs.copyFileSync(file,backup+'/'+file);}
let swapped=false;
try{
 fs.renameSync('public/audio',backup+'/audio');fs.renameSync(stage+'/audio','public/audio');swapped=true;
 for(const file of configs){const value=JSON.parse(fs.readFileSync(file,'utf8'));value.audio={...recipe};fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}
 for(const[file,scope]of manifests.map((f,i)=>[f,['word-bank','passage','listening'][i]]))fs.writeFileSync(file,JSON.stringify({version:1,files:grouped[scope]},null,2)+'\n');
 fs.writeFileSync('resources/generated/voicebox-audio-manifest.json',JSON.stringify({version:2,generatedAt:new Date().toISOString(),recipe,sourceHashesBeforePublish:catalog.sourceHashes,files,teachingReview:'pending'},null,2)+'\n');
 fs.writeFileSync(folder+'/publication.json',JSON.stringify({status:'published-locally-not-deployed',at:new Date().toISOString(),files:catalog.jobs.length,backup,recipe},null,2));
 console.log(`Published ${catalog.jobs.length} local Heart audio files; rollback data: ${backup}`);
}catch(error){if(swapped){fs.renameSync('public/audio',stage+'/failed-audio');fs.renameSync(backup+'/audio','public/audio');}else if(!fs.existsSync('public/audio')&&fs.existsSync(backup+'/audio'))fs.renameSync(backup+'/audio','public/audio');for(const file of [...configs,...manifests])fs.copyFileSync(backup+'/'+file,file);throw error;}
