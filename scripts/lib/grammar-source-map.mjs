import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
export function checkGrammarSourceMap(lessons,root) {
 const read=relative=>JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));
 const map=read('resources/reviewed/grammar-source-map.json');
 const fail=message=>{throw Error(`课程来源映射：${message}`);};
 if(map.version!==1||map.sourceReview!=='visual-reference-checked-not-teaching-approval')fail('版本或来源状态无效');
 const primary=read('resources/reviewed/curriculum-vocabulary-index.json').source;
 if(map.source?.file!==primary.file||map.source.sha256!==primary.sha256||crypto.createHash('sha256').update(fs.readFileSync(path.join(root,primary.file))).digest('hex')!==map.source.sha256)fail('来源原件摘要不一致');
 if(JSON.stringify(map.source.physicalPages)!=='[145,146,147,148,149]'||JSON.stringify(map.source.printedPages)!=='[138,139,140,141,142]')fail('来源页码无效');
 if(!Array.isArray(map.nodes)||!Array.isArray(map.lessons))fail('节点或课程列表缺失');
 const ids=new Set();
 for(const node of map.nodes){
  if(!node.id||ids.has(node.id)||!node.label)fail('来源节点重复或无标识');ids.add(node.id);
  if(node.reference){if(node.reference!=='curriculum-vocabulary-supplements.json'||node.requirement!=='vocabulary-reference'||!fs.existsSync(path.join(root,'resources/reviewed',node.reference)))fail('词汇引用无效');}
  else if(!map.source.physicalPages.includes(node.physicalPage)||node.printedPage!==node.physicalPage-7||!['standard','comprehension-only','recognise-and-understand'].includes(node.requirement))fail(`来源节点页码或要求无效 ${node.id}`);
 }
 for(const id of ['interjection','formation-abbreviation','nonfinite-ing','nonfinite-ed','agreement'])if(map.nodes.find(node=>node.id===id)?.requirement!=='comprehension-only')fail(`理解要求标记不可丢失 ${id}`);
 if(map.nodes.find(node=>node.id==='clause-relative')?.requirement!=='recognise-and-understand')fail('关系从句理解要求不可丢失');
 const mapped=new Set(),known=new Set(lessons.map(lesson=>lesson.id));
 for(const item of map.lessons){
  if(!known.has(item.lessonId)||mapped.has(item.lessonId))fail(`未知或重复课程 ${item.lessonId}`);mapped.add(item.lessonId);
  if(!Array.isArray(item.sourceNodeIds)||!item.sourceNodeIds.length||new Set(item.sourceNodeIds).size!==item.sourceNodeIds.length||item.sourceNodeIds.some(id=>!ids.has(id)))fail(`未知来源节点 ${item.lessonId}`);
  if(!['topic-reference','extension-not-explicitly-listed','applied-combination','practice-beyond-minimum-recognition','vocabulary-reference'].includes(item.mappingType)||item.coverage!=='introductory-partial'||item.teachingReview!=='pending'||item.examYearVerification!=='pending'||!item.note)fail(`教学/年度状态或范围无效 ${item.lessonId}`);
 }
 for(const lesson of lessons)if(!mapped.has(lesson.id))fail(`缺少课程来源映射 ${lesson.id}`);
 if(map.lessons.find(item=>item.lessonId==='tag-questions')?.mappingType!=='extension-not-explicitly-listed')fail('反意疑问拓展标记不可丢失');
 if(map.lessons.find(item=>item.lessonId==='gerunds')?.mappingType!=='practice-beyond-minimum-recognition')fail('动名词理解边界不可丢失');
 console.log(`课程来源映射通过：${mapped.size}课、${ids.size}来源节点；教学与年度状态仍待核验。`);
}
