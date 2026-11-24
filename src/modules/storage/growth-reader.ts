import { openLearningDatabase, grammarRestoreEpochKey } from "./grammar-store";
import { localOwner } from "./identity";
import { learningGrowth } from "../learning/growth";
import { readStateStrict } from "../learning/progress";
import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey, sentenceRowKey } from "../learning/sentence-expression-evidence";
const keys=["english-wordbank-v1","english-learning-v1","english-passages-v1","english-skills-v1",sentenceExpressionKey,sentenceMirrorOwnerKey,"english-local-owner-v1"];
interface Row { raw:string|null; epoch:string }
const validRow = (row: unknown): row is Row => !!row && typeof row === "object" && !Array.isArray(row) && (typeof (row as Row).raw === "string" || (row as Row).raw === null) && typeof (row as Row).epoch === "string";
/** A readonly transaction waits for earlier writers, including restores. No mirror repair or reward writes. */
export async function readCommittedGrowth(owner:string, now:number, active:()=>boolean, signal:AbortSignal) {
  const epoch = localStorage.getItem(grammarRestoreEpochKey) ?? "";
  const db=await openLearningDatabase(signal);
  try{return await new Promise<ReturnType<typeof learningGrowth>>((resolve,reject)=>{
    const tx=db.transaction("owners","readonly"),store=tx.objectStore("owners");
    let grammar:Row|undefined,sentences:Row|undefined;
    const abort=()=>{try{tx.abort();}catch{}};signal.addEventListener("abort",abort,{once:true});
    tx.onabort=()=>{signal.removeEventListener("abort",abort);reject(signal.reason??tx.error??new Error("成长读取未完成。"));};
    tx.oncomplete=()=>{
      signal.removeEventListener("abort",abort);
      try{
        if(signal.aborted||!active()||localOwner()!==owner)throw Error("成长读取身份已变化。");
        if(epoch !== (localStorage.getItem(grammarRestoreEpochKey) ?? ""))throw Error("成长读取期间记录已恢复，请重新读取。");
        if((grammar !== undefined && !validRow(grammar)) || (sentences !== undefined && !validRow(sentences)))throw Error("成长事务记录格式无法核对。");
        const values:Record<string,string|null>=Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)]));
        // Damaged owned mirrors are kept for review, even if a canonical row is still readable.
        readStateStrict(values["english-learning-v1"]);
        if(values[sentenceMirrorOwnerKey]===owner)readSentenceStateStrict(values[sentenceExpressionKey]);
        if(grammar!==undefined)values["english-learning-v1"]=grammar.raw;
        if(sentences!==undefined){values[sentenceExpressionKey]=sentences.raw;values[sentenceMirrorOwnerKey]=owner;}
        const value=learningGrowth({getItem:key=>values[key]??null},now);
        if(!active()||localOwner()!==owner)throw Error("成长读取身份已变化。");
        resolve(value);
      }catch(error){reject(error);}
    };
    const g=store.get(owner),s=store.get(sentenceRowKey(owner));g.onsuccess=()=>{grammar=g.result;};s.onsuccess=()=>{sentences=s.result;};
    if(signal.aborted)abort();
  });}finally{db.close();}
}
