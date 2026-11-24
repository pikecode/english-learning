import {spawn} from 'node:child_process';
const checks=spawn(process.execPath,['scripts/check-learning.mjs'],{env:{...process.env,EVIDENCE_FIXTURES:'1'},stdio:'inherit'});
const code=await new Promise((resolve,reject)=>{checks.once('error',reject);checks.once('exit',resolve);});
if(code!==0)throw Error(`Evidence rule checks failed with exit code ${code}`);
await import('./browser/question-evidence.mjs');
