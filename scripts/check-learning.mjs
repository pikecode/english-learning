import { checkWritingRevision } from "./lib/check-writing-revision.mjs";
import { checkGrowth } from "./lib/check-growth.mjs";
import { checkLearningGoals } from "./lib/check-learning-goals.mjs";
import { checkDailySentences } from "./lib/check-daily-sentences.mjs";
import { checkSentenceExpression } from "./lib/check-sentence-expression.mjs";
import { checkWordBankFeedback } from "./lib/check-word-bank-feedback.mjs";
import { indexedDB } from "fake-indexeddb";
globalThis.indexedDB = indexedDB;
import assert from "node:assert/strict";
import { checkQuestionEvidence } from "./lib/check-question-evidence.mjs";
import { checkQuestionClock } from "./lib/check-question-clock.mjs";
import { checkGrammarConfidence } from "./lib/check-grammar-confidence.mjs";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { stripTypeScriptTypes } from "node:module";
const temporary = fs.mkdtempSync(
  path.join(os.tmpdir(), "english-learning-check-"),
);
try {
  for (const name of [
    "id",
    "short-answer",
    "sentence-expression",
    "sentence-expression-evidence",
    "catalog-meta",
    "passage-state",
    "study-rhythm",
    "mini-mock",
    "word-forge",
    "notice-inspector",
    "word-bank-meta",
    "word-bank",
    "word-bank-feedback",
    "passage-recommendation",
    "progress",
    "grammar-confidence",
    "question-evidence",
    "question-page-clock",
    "sentence-support",
    "vocabulary-profile",
    "passages",
    "skills",
    "reading",
    "listening",
    "cloze",
    "word-form",
    "writing",
    "oral-response",
    "growth",
    "overall-route",
    "learning-goals",
    "notice-time-course",
    "learning-route",
    "daily-plan",
    "weak-review",
    "daily-preference",
    "skill-content",
    "summary",
    "content",
    "curriculum",
    "grammar-session",
    "answers",
    "question-support",
  ]) {
    const source = fs.readFileSync(
      new URL(`../src/modules/learning/${name}.ts`, import.meta.url),
      "utf8",
    );
    fs.writeFileSync(
      path.join(temporary, `${name}.mjs`),
      stripTypeScriptTypes(source)
        .replace(/(["'])\.\/([a-z-]+)\1/g, '"./$2.mjs"')
        .replace(
          /(["'])\.\/([a-z-]+)\.json\1/g,
          '"./$2.json" with { type: "json" }',
        ),
    );
  }
  for (const name of ["backup", "identity", "sync-merge", "grammar-store", "learning-store", "sentence-store", "growth-reader"]) {
    const source = fs.readFileSync(
      new URL(`../src/modules/storage/${name}.ts`, import.meta.url),
      "utf8",
    );
    fs.writeFileSync(
      path.join(temporary, `${name}.mjs`),
      stripTypeScriptTypes(source)
        .replace(/(["'])\.\.\/learning\/([a-z-]+)\1/g, '"./$2.mjs"')
        .replace(/(["'])\.\/([a-z-]+)\1/g, '"./$2.mjs"'),
    );
  }
  fs.copyFileSync(
    new URL("../src/modules/learning/grammar-lessons.json", import.meta.url),
    path.join(temporary, "grammar-lessons.json"),
  );
  fs.copyFileSync(
    new URL("../src/modules/learning/additional-review.json", import.meta.url),
    path.join(temporary, "additional-review.json"),
  );
  fs.copyFileSync(
    new URL("../src/modules/learning/grammar-glossary.json", import.meta.url),
    path.join(temporary, "grammar-glossary.json"),
  );
  fs.copyFileSync(
    new URL("../src/modules/learning/passage-expansion.json", import.meta.url),
    path.join(temporary, "passage-expansion.json"),
  );
  fs.copyFileSync(new URL("../src/modules/learning/catalog-meta.json", import.meta.url), path.join(temporary, "catalog-meta.json"));
  fs.copyFileSync(new URL("../src/modules/learning/word-bank-index.json", import.meta.url), path.join(temporary, "word-bank-index.json"));
  fs.copyFileSync(new URL("../src/modules/learning/word-bank-content.json", import.meta.url), path.join(temporary, "word-bank-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/short-answer-content.json", import.meta.url), path.join(temporary, "short-answer-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/reading-text-content.json", import.meta.url), path.join(temporary, "reading-text-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/listening-notices.json", import.meta.url), path.join(temporary, "listening-notices.json"));
  fs.copyFileSync(new URL("../src/modules/learning/cloze-content.json", import.meta.url), path.join(temporary, "cloze-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/word-form-content.json", import.meta.url), path.join(temporary, "word-form-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/oral-response-content.json", import.meta.url), path.join(temporary, "oral-response-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/sentence-expression-content.json",import.meta.url),path.join(temporary,"sentence-expression-content.json"));
  const load = (name) =>
    import(pathToFileURL(path.join(temporary, `${name}.mjs`)).href);
  await checkSentenceExpression(load);
  await checkDailySentences(load);
  await checkLearningGoals(load);
  await checkGrowth(load);
  await checkWritingRevision(load);
  await checkWordBankFeedback(load);
  const questionEvidenceFixtures = await checkQuestionEvidence(load);
  await checkGrammarConfidence(load, questionEvidenceFixtures);
  await checkQuestionClock(load);
  if (process.env.EVIDENCE_FIXTURES === "1") {
    fs.mkdirSync("tmp/browser", { recursive: true });
    fs.writeFileSync("tmp/browser/question-evidence-fixtures.json", JSON.stringify(questionEvidenceFixtures));
  }
  {
    const { questionWords, validQuestionMeanings } = await load("question-support");
    const { readGrammarCursorStrict } = await load("grammar-session");
    const { parseSnapshot } = await load("backup");
    const { lessons } = await load("content");
    assert.equal(questionWords("In May",{may:"五月"}).find(word=>word.word==="May").meaning,"五月");
    assert.equal(questionWords("May I start?")[0].meaning,"可能；可以");
    assert.equal(questionWords("constructor")[0].meaning,null);
    const lesson=lessons.find(item=>item.id==="date-expressions");
    const cursor={version:1,session:{id:"context-words",mode:"practice",lesson,questions:lesson.practice,sourceLessonIds:[lesson.id,lesson.id]},index:1,choice:null,submitted:false,hinted:false,usedHint:false,score:1,finished:false};
    assert.equal(readGrammarCursorStrict(JSON.stringify(cursor)).session.questions[1].wordMeanings.may,"五月");
    assert.ok(parseSnapshot({"english-grammar-session-v1":JSON.stringify(cursor)}));
    const legacy=structuredClone(cursor);delete legacy.session.questions[1].wordMeanings;assert.ok(readGrammarCursorStrict(JSON.stringify(legacy)));
    for(const invalid of [null,[],"五月",{May:"五月"},{other:"五月"},{may:""},{may:"x".repeat(201)},{may:2}]){
      assert.equal(validQuestionMeanings(lesson.practice[1].prompt,invalid),false);
      const bad=structuredClone(cursor);bad.session.questions[1].wordMeanings=invalid;
      assert.throws(()=>readGrammarCursorStrict(JSON.stringify(bad)));
      assert.equal(parseSnapshot({"english-grammar-session-v1":JSON.stringify(bad)}),null);
    }
  }
  {
    const { lessons } = await load("content");
    const { prerequisiteLesson, lessonQuestions, recommendedGrammarTask } = await load("curriculum");
    const { emptyState } = await load("progress");
    const date = lessons.find(lesson=>lesson.id==="date-expressions");
    assert.ok(date);assert.equal(date.practice.length,2);assert.equal(date.review.length,4);
    assert.notEqual(prerequisiteLesson(date,emptyState).id,date.id);
    const ready={...emptyState,progress:Object.fromEntries(lessons.map(lesson=>[lesson.id,{level:1,due:null}]))};
    assert.equal(prerequisiteLesson(date,ready).id,date.id);
    assert.deepEqual(lessonQuestions(date,"review",emptyState),date.review.slice(0,2));
    const once={...emptyState,attempts:[{id:"date-round",lessonId:date.id,mode:"review",at:"2026-11-22T00:00:00Z",correct:2,total:2,hinted:false}]};
    assert.deepEqual(lessonQuestions(date,"review",once),date.review.slice(2));
    const boundary=Date.parse("2026-11-22T00:00:00Z");
    const nearing={...emptyState,progress:{"since-for":{level:1,due:new Date(boundary).toISOString()}}};
    assert.equal(recommendedGrammarTask(nearing,boundary-1).mode,"practice");
    assert.equal(recommendedGrammarTask(nearing,boundary).lesson.id,"since-for");
    assert.equal(recommendedGrammarTask(nearing,boundary).mode,"review");
  }
  {
    const { readDailyBudgetPreference, dailyBudgetPreferenceKey } = await load("daily-preference");
    assert.equal(readDailyBudgetPreference(null),20);
    for(const budget of [20,30,45]) assert.equal(readDailyBudgetPreference(JSON.stringify({version:1,budget})),budget);
    for(const raw of ["broken","null",JSON.stringify({version:2,budget:20}),JSON.stringify({version:1,budget:"30"}),JSON.stringify({version:1,budget:60})])assert.throws(()=>readDailyBudgetPreference(raw));
    assert.notEqual(dailyBudgetPreferenceKey("guest"),dailyBudgetPreferenceKey("account-a"));
    assert.notEqual(dailyBudgetPreferenceKey("account/a"),dailyBudgetPreferenceKey("account%2Fa"));
  }
  {
    const { dailyPlan } = await load("daily-plan");
    const { checkLearningRoute } = await import("./lib/check-learning-route.mjs");
    await checkLearningRoute(load);
    const { checkOverallRoute } = await import("./lib/check-overall-route.mjs");
    await checkOverallRoute(load);
    const { checkNoticeTimeCourse } = await import("./lib/check-notice-time-course.mjs");
    await checkNoticeTimeCourse(load);
    const { wordBankEntries, emptyWordBank, learnBankWord, wordBankKey } = await load("word-bank");
    const { lessons } = await load("content");
    const { readingTasks, listeningTasks } = await load("skill-content");
    const now = Date.parse("2026-11-22T02:00:00Z"), raw = {};
    const store = { getItem: key => raw[key] ?? null };
    for (const [budget, count, minutes] of [[20,4,20],[30,6,30],[45,8,42]]) {
      const plan = dailyPlan(store, now, budget);
      assert.equal(plan.tasks.length,count); assert.equal(plan.estimatedMinutes,minutes); assert.equal(plan.completed,0);
    }
    assert.equal(Object.keys(raw).length,0);
    const weakReading={id:"daily-weak-reading",kind:"reading",taskId:readingTasks[0].id,at:new Date(now-86400000).toISOString(),correct:false,assisted:false};
    const weakListening={...weakReading,id:"daily-weak-listening",kind:"listening",taskId:listeningTasks[0].id,at:new Date(now-2*86400000).toISOString()};
    let reviewRows=[weakReading,weakListening];
    const reviewStore={getItem:key=>key==="english-skills-v1"?JSON.stringify(reviewRows):null};
    let application=dailyPlan(reviewStore,now,20).tasks[0];
    assert.equal(application.id,"application");assert.equal(application.targetKind,"listening");assert.equal(application.due,true);
    assert.equal(dailyPlan(reviewStore,now,20).completed,0);
    reviewRows.push({...weakListening,id:"daily-listening-cleared",at:new Date(now-1000).toISOString(),correct:true});
    application=dailyPlan(reviewStore,now,20).tasks.find(task=>task.id==="application");
    assert.equal(application.targetKind,"listening");assert.equal(application.done,true,"今日领域练过不因另有到期项变回未完成");
    assert.equal(application.title,"今天已练听记");assert.equal(application.due,false);
    const newerReading={...weakReading,id:"today-read",at:new Date(now-500).toISOString(),assisted:true};
    reviewRows.push(newerReading,{...newerReading,id:"unknown-today",taskId:"unknown-task",at:new Date(now).toISOString()});
    application=dailyPlan(reviewStore,now,20).tasks.find(task=>task.id==="application");
    assert.equal(application.title,"今天已练阅读");assert.match(application.evidence,/本次使用过帮助/);
    reviewRows.reverse();assert.equal(dailyPlan(reviewStore,now,20).tasks.find(task=>task.id==="application").title,"今天已练阅读");
    reviewRows=[{...weakReading,at:new Date(now-86400000+1).toISOString()}];
    assert.equal(dailyPlan(reviewStore,now,20).tasks.find(task=>task.id==="application").due,false);
    reviewRows=[{...weakReading,taskId:"unknown-task"}];
    assert.equal(dailyPlan(reviewStore,now,20).tasks.find(task=>task.id==="application").due,false);
    const saturated = {version:1,entries:Object.fromEntries(wordBankEntries.map(entry=>[entry.id,[now-86400000,now+86400000,0,0,[]]])),days:[]};
    const saturatedStore = {getItem:key=>key===wordBankKey?JSON.stringify(saturated):null};
    let limited=dailyPlan(saturatedStore,now,20);
    assert.equal(limited.total,3);assert.equal(limited.completed,0);assert.equal(limited.estimatedMinutes,16);
    assert.equal(limited.tasks.find(task=>task.id==="words").available,false);
    assert.equal(limited.tasks[0].id,"passages");
    for(const entry of wordBankEntries.slice(0,2)) delete saturated.entries[entry.id];
    limited=dailyPlan(saturatedStore,now,20);
    assert.equal(limited.total,4);assert.match(limited.tasks.find(task=>task.id==="words").title,/2/);
    for(const entry of wordBankEntries.slice(0,2)) saturated.entries[entry.id]=[now,now+86400000,0,0,[]];
    limited=dailyPlan(saturatedStore,now,20);
    assert.equal(limited.tasks.find(task=>task.id==="words").done,true);
    assert.match(limited.tasks.find(task=>task.id==="words").evidence,/2 \/ 2/);
    let bank=emptyWordBank();
    for(const entry of wordBankEntries.slice(0,5)) bank=learnBankWord(bank,entry.id,now-1000);
    raw[wordBankKey]=JSON.stringify(bank);
    raw["english-learning-v1"]=JSON.stringify({version:1,attempts:[{id:"daily-grammar",lessonId:lessons[0].id,mode:"diagnostic",at:new Date(now).toISOString(),correct:0,total:1,hinted:true}],progress:{[lessons[0].id]:{level:0,due:new Date(now-86400000).toISOString()}}});
    assert.equal(dailyPlan(store,now,20).completed,1);
    assert.equal(dailyPlan(store,now,20).tasks[0].id,"grammar");
    const grammar=JSON.parse(raw["english-learning-v1"]); grammar.attempts[0].mode="practice";raw["english-learning-v1"]=JSON.stringify(grammar);
    raw["english-skills-v1"]=JSON.stringify([{id:"daily-read",kind:"reading",taskId:readingTasks[0].id,at:new Date(now).toISOString(),correct:false,assisted:true}]);
    assert.equal(dailyPlan(store,now,20).completed,3);
    assert.equal(dailyPlan(store,now,20).tasks.find(task=>task.id==="grammar").title,`已练专项：${lessons[0].title}`);
    assert.equal(dailyPlan(store,now,20).tasks.find(task=>task.id==="grammar").due,false);
    assert.equal(dailyPlan(store,Date.parse("2026-11-22T16:00:00Z"),20).completed,0);
    raw["english-skills-v1"]=JSON.stringify([{id:"daily-unknown",kind:"reading",taskId:"unknown-task",at:new Date(now).toISOString(),correct:true,assisted:false}]);
    assert.equal(dailyPlan(store,now,20).completed,2);
    const { clozeTexts } = await load("cloze");
    const blanks = clozeTexts[0].blanks.map((blank,index)=>({id:`daily-cloze-${index}`,kind:"cloze",taskId:blank.id,text:"answer",at:new Date(now).toISOString(),correct:false,assisted:true}));
    raw["english-skills-v1"]=JSON.stringify(blanks.slice(0,1));
    assert.equal(dailyPlan(store,now,45).tasks.find(task=>task.id==="cloze").done,false);
    raw["english-skills-v1"]=JSON.stringify([...blanks,...blanks]);
    assert.equal(dailyPlan(store,now,45).tasks.find(task=>task.id==="cloze").done,true);
    raw["english-passages-v1"]=JSON.stringify({version:1,progress:{"school-team":{listened:[0],followed:[],recalled:{},transfer:false,updatedAt:new Date(now).toISOString(),dueAt:null}}});
    assert.equal(dailyPlan(store,now,20).tasks.find(task=>task.id==="passages").done,true);
    raw["english-skills-v1"]="broken";assert.throws(()=>dailyPlan(store,now,20));
    assert.throws(()=>dailyPlan(store,now,21));
  }
  {
    const { wordFormTasks, wordFormCategoryProgress, wordFormProgress, wordFormContextProgress, nextWordFormTask } = await load("word-form");
    const { readSkillRecordsStrict, nextSkillTaskIndex } = await load("skills");
    const record = (index, time, correct = true, assisted = false) => ({ id: `wf-${index}-${time}-${correct}-${assisted}`, kind: "word-form", taskId: wordFormTasks[index].id, at: new Date(time).toISOString(), text: wordFormTasks[index].modelAnswer, correct, assisted });
    const day = 86400000;
    assert.equal(nextWordFormTask([], day).index, 0);
    assert.equal(nextWordFormTask([record(0, 1000, false)], day).index, 1, "当天薄弱题不抢在未练题前");
    assert.equal(nextWordFormTask([record(0, 1000, false)], day + 1000).index, 0, "满24小时回到薄弱题");
    assert.equal(nextWordFormTask([record(0, 1000, true, true)], day + 1000).index, 0);
    assert.equal(nextWordFormTask([record(0, 1000, false), record(0, 2000)], day + 2000).index, 1, "后来的独立答对移出薄弱题");
    const all = wordFormTasks.map((_, index) => record(index, index + 1));
    assert.equal(nextWordFormTask(all, day + 100).index, 0);
    assert.equal(nextWordFormTask([...all, record(5, 100, false)], day + 100).index, 5, "到期薄弱题优先于更早的独立答对");
    assert.equal(nextWordFormTask([{ ...record(0, 1, false), taskId: "future-task" }], day + 1).index, 0);
    const conflict = [{ ...record(0, 1000), id: "wf-device-a" }, { ...record(0, 1000, true, true), id: "wf-device-b" }];
    assert.equal(nextWordFormTask(conflict, day + 1000).index, 0);
    assert.deepEqual(nextWordFormTask(conflict, day + 1000), nextWordFormTask([...conflict].reverse(), day + 1000));
    assert.equal(nextWordFormTask([record(0, day * 3, false)], day).index, 1, "未来时间不会提前到期");

    const foundation = wordFormTasks.flatMap((task, index) => task.stage === "foundation" ? [record(index, index + 1)] : []);
    assert.equal(wordFormContextProgress(foundation).attempted, 0, "基础题不能点亮换句子目标");
    assert.equal(wordFormTasks[nextWordFormTask(foundation, day).index].stage, "context-check", "旧基础记录续接新题而非重置进度");
    assert.equal(wordFormContextProgress(foundation).unassistedCorrect, 0);
    const contextCount = wordFormTasks.filter(task => task.stage === "context-check").length;
    const verbCount = wordFormTasks.filter(task => task.category === "verb").length;
    const numberCount = wordFormTasks.filter(task => task.category === "number").length;
    assert.equal(wordFormTasks.length, 100);
    assert.equal(wordFormContextProgress(all).attempted, contextCount);
    assert.equal(wordFormContextProgress(all).unassistedCorrect, contextCount);
    const legacy = all.filter(record => !wordFormTasks.find(task => task.id === record.taskId).id.startsWith("word-form-verb-"));
    assert.equal(legacy.length, wordFormTasks.length - verbCount);
    const continued = nextWordFormTask(legacy, day);
    assert.equal(wordFormTasks[continued.index].id, "word-form-verb-play", "旧非动词记录应续到新增动词题");
    const verbGoal = wordFormCategoryProgress(legacy).find(category => category.id === "verb");
    assert.deepEqual([verbGoal.total, verbGoal.unattempted, verbGoal.unassistedCorrect], [verbCount, verbCount, 0]);
    const first = record(0, 1000), newer = record(0, 2000, false), helped = record(1, 1000, true, true);
    assert.equal(nextSkillTaskIndex([first, newer], "word-form", wordFormTasks), 1);
    const rows = wordFormCategoryProgress([newer, first, helped, { ...first, id: "unknown", taskId: "future-task" }]);
    assert.deepEqual([rows[0].unattempted, rows[0].toPractise, rows[0].unassistedCorrect], [numberCount - 2, 2, 0]);
    for (const row of rows) assert.equal(row.unattempted + row.toPractise + row.unassistedCorrect, row.total);
    const tie = [{ ...first, id: "a" }, { ...first, id: "b", assisted: true }];
    assert.deepEqual(wordFormCategoryProgress(tie), wordFormCategoryProgress([...tie].reverse()));
    assert.equal(wordFormProgress(tie).unassistedCorrect, 0);
    assert.equal(readSkillRecordsStrict(JSON.stringify([first])).length, 1);
    for (const invalid of [{ ...first, correct: null }, { ...first, taskId: "" }, { ...first, text: " " }, { ...first, text: "x".repeat(101) }]) assert.throws(() => readSkillRecordsStrict(JSON.stringify([invalid])));
  }
  {
    const { readStateStrict, recordAttempt } = await load("progress");
    const { parseSnapshot } = await load("backup");
    const attempt = { id: "strict-grammar", lessonId: "since-for", mode: "practice", at: "2026-11-22T00:00:00Z", correct: 1, total: 1, hinted: false };
    const valid = recordAttempt(readStateStrict(null), attempt);
    assert.deepEqual(readStateStrict(JSON.stringify(valid)), valid);
    assert.deepEqual(recordAttempt(valid, attempt), valid);
    assert.throws(() => recordAttempt(valid, { ...attempt, hinted: true }));
    for (const invalid of ["", "{broken", "[]", JSON.stringify({ version: 1, attempts: [], progress: [] }), JSON.stringify({ ...valid, attempts: [{ ...attempt, id: "" }] }), JSON.stringify({ ...valid, attempts: [attempt, { ...attempt, correct: 0 }] }), JSON.stringify({ ...valid, progress: { "since-for": { level: 7, due: null } } }), JSON.stringify({ ...valid, progress: { "since-for": { level: 1, due: 1000 } } })]) {
      assert.throws(() => readStateStrict(invalid));
      assert.equal(parseSnapshot({ "english-learning-v1": invalid }), null);
    }
  }
  {
    const { latestWritingRecord, writingProgress, writingWordCount } = await load("writing");
    const text = "Hi Alex, I recommend the reading club. It meets on Friday in the school library. You can read stories and make friends there. I think you will enjoy it very much.";
    const record = { id: "writing-old", kind: "writing", taskId: "task-a", at: "2026-11-21T00:00:00Z", text, correct: null, assisted: true, contentChecklist: [true, true, true], wordCount: 999 };
    const newer = { ...record, id: "writing-new", at: "2026-11-22T00:00:00Z", text: "Hi Alex.", assisted: false, contentChecklist: [false, false, false] };
    assert.equal(latestWritingRecord([newer, record], "task-a").id, newer.id);
    assert.equal(latestWritingRecord([{ ...record, taskId: undefined }], "task-a"), undefined);
    const tie = [record, { ...record, id: "independent", assisted: false }];
    assert.equal(latestWritingRecord(tie, "task-a").assisted, true);
    assert.deepEqual(latestWritingRecord(tie, "task-a"), latestWritingRecord([...tie].reverse(), "task-a"));
    const goals = writingProgress([record, newer], [{ id: "task-a", title: "A" }, { id: "task-b", title: "B" }]);
    assert.equal(goals.filter(goal => goal.attempted).length, 1);
    assert.equal(goals[0].words, 2); assert.equal(goals[0].lengthReached, false);
    assert.equal(writingProgress([record], [{ id: "task-a", title: "A" }])[0].words, writingWordCount(text));
  }
  {
    const { oralResponseTasks, oralResponseProgress, oralResponseGoals } = await load("oral-response");
    const { readSkillRecordsStrict } = await load("skills");
    const { parseSnapshot } = await load("backup");
    const record={id:"oral-self-report",kind:"oral-response",taskId:oralResponseTasks[0].id,at:"2026-11-22T00:00:00Z",correct:null,assisted:true,selfReported:true,practiceSeconds:0,contentChecklist:[true,false,false],text:""};
    assert.equal(readSkillRecordsStrict(JSON.stringify([record])).length,1);
    assert.ok(parseSnapshot({"english-skills-v1":JSON.stringify([record])}));
    assert.equal(oralResponseProgress([record,{...record,id:"oral-again"},{...record,id:"unknown",taskId:"unknown-oral"}]).attempted,1);
    const newer={...record,id:"newer-oral",at:"2026-11-23T00:00:00Z",assisted:false,contentChecklist:[true,true,true]};
    assert.equal(oralResponseGoals([newer,record])[0].checked,3);
    assert.deepEqual(oralResponseGoals([newer,record])[0].remaining,[]);
    assert.equal(oralResponseGoals([record,newer])[1].attempted,false);
    const tie={...newer,id:"tie-oral",assisted:true,contentChecklist:[true,false,false]};
    for(const rows of [[newer,tie],[tie,newer]]) {
      assert.equal(oralResponseGoals(rows)[0].checked,1);
      assert.equal(oralResponseGoals(rows)[0].assisted,true);
      assert.deepEqual(oralResponseGoals(rows)[0].remaining,oralResponseTasks[0].checklist.slice(1));
    }
    for(const patch of [{selfReported:false},{correct:true},{practiceSeconds:-1},{practiceSeconds:601},{practiceSeconds:0.5},{taskId:""},{contentChecklist:undefined},{text:"x".repeat(401)}])assert.throws(()=>readSkillRecordsStrict(JSON.stringify([{...record,...patch}])));
    const {learningSummary}=await load("summary");
    const summary=learningSummary({getItem:key=>key==="english-skills-v1"?JSON.stringify([record]):null},Date.parse(record.at));
    assert.equal(summary.gradedQuestions,0);assert.match(summary.events[0].detail,/非自动评分/);
  }
  const bank = await load("word-bank");
  const bankId = bank.wordBankEntries[0].id;
  const t = Date.parse("2026-11-22T09:00:00+08:00"), day = 86400000;
  {
    const { nextReadingTaskIndex, readingProgress, readingRecommendation } = await load("reading");
    const { readingTasks } = await load("skill-content");
    const record = (index, offset, correct = true, assisted = false) => ({ id: `reading-${index}-${offset}`, taskId: readingTasks[index].id, kind: "reading", at: new Date(t + offset).toISOString(), correct, assisted });
    assert.equal(nextReadingTaskIndex([], readingTasks, t + 100), 0);
    assert.equal(nextReadingTaskIndex([record(0, 1, false), record(0, 2, true, true)], readingTasks, t + 100), 1, "同题重练不能跳过下一道未做题");
    const legacy = [record(0, 1), record(0, 2)].map(({ taskId, ...item }) => item);
    assert.equal(nextReadingTaskIndex(legacy, readingTasks, t + 100), 2);
    assert.equal(nextReadingTaskIndex([{ ...record(0, 1), taskId: "future-unknown" }], readingTasks, t + 100), 0);
    const all = readingTasks.map((task, index) => record(index, index + 1));
    assert.equal(nextReadingTaskIndex(all, readingTasks, t + 100), 0);
    assert.equal(nextReadingTaskIndex([...all, record(0, 100)], readingTasks, t + 100), 1);
    assert.equal(readingRecommendation([record(2, 1, false)], readingTasks, t + day).dueCount, 0);
    assert.equal(readingRecommendation([record(2, 1, false)], readingTasks, t + day + 1).index, 2);
    assert.equal(readingRecommendation([record(2, 1, true, true)], readingTasks, t + day + 1).dueCount, 1);
    assert.equal(readingRecommendation([record(2, 1, false), record(2, 2)], readingTasks, t + day + 2).index, 0);
    assert.equal(readingRecommendation([record(2, 1, false), record(1, 2, false)], readingTasks, t + day + 2).index, 2);
    const weakTie = [{ ...record(2, 1), id: "reading-tie-a" }, { ...record(2, 1, true, true), id: "reading-tie-b" }];
    assert.deepEqual(readingRecommendation(weakTie, readingTasks, t + day + 1), readingRecommendation([...weakTie].reverse(), readingTasks, t + day + 1));
    assert.equal(readingRecommendation(weakTie, readingTasks, t + day + 1).index, 2);
    assert.equal(readingRecommendation([record(2, day * 3, false)], readingTasks, t + day).dueCount, 0);
    assert.equal(readingRecommendation([], [], t).index, 0);
    const progress = readingProgress([...all, record(0, 100, false), record(0, -1)], readingTasks);
    assert.equal(progress.reduce((sum, item) => sum + item.total, 0), readingTasks.length);
    assert.equal(progress.reduce((sum, item) => sum + item.attempted, 0), readingTasks.length);
    assert.equal(progress.reduce((sum, item) => sum + item.unassistedCorrect, 0), readingTasks.length - 1, "迟到的旧记录不能掩盖较新的错误");
    assert.equal(readingProgress([record(0, 1), record(0, 2, true, true)], readingTasks)[0].unassistedCorrect, 0);
    const simultaneous = [{ ...record(0, 1), id: "device-a" }, { ...record(0, 1, true, true), id: "device-b" }];
    assert.deepEqual(readingProgress(simultaneous, readingTasks), readingProgress([...simultaneous].reverse(), readingTasks), "并行同一时间的统计应与数组顺序无关");
    assert.equal(readingProgress(simultaneous, readingTasks)[0].unassistedCorrect, 0);
    const { parseSnapshot } = await load("backup");
    assert.ok(parseSnapshot({ "english-skills-v1": JSON.stringify(all) }));
    const { learningSummary } = await load("summary");
    const summary = learningSummary({ getItem: key => key === "english-skills-v1" ? JSON.stringify([record(0, 1, true, true)]) : null }, t + 1);
    assert.equal(summary.events[0].detail, "本次答对 · 使用帮助");
  }
  {
    const { nextSkillTaskIndex } = await load("skills");
    const { listeningTasks } = await load("skill-content");
    const { listeningNotices, listeningProgress, listeningRecommendation } = await load("listening");
    const { matchesEnglishAnswer } = await load("answers");
    const record = (taskId, offset, correct = true, assisted = false) => ({ id: `listen-${taskId}-${offset}`, taskId, kind: "listening", at: new Date(t + offset).toISOString(), correct, assisted });
    const first = listeningTasks.slice(0, 4).map((task, index) => record(task.id, index));
    const group = listeningNotices[0].questions;
    assert.equal(listeningRecommendation([],listeningTasks,t).index,0);
    assert.equal(listeningRecommendation([record(listeningTasks[0].id,1,false)],listeningTasks,t+day).index,1);
    assert.equal(listeningRecommendation([record(listeningTasks[0].id,1,false)],listeningTasks,t+day+1).index,0);
    assert.equal(listeningRecommendation([record(listeningTasks[0].id,1,false),record(listeningTasks[0].id,2)],listeningTasks,t+day+2).dueCount,0);
    const dueGroup=group.slice(0,2).map((question,index)=>record(question.id,index+1,true,true));
    assert.equal(listeningRecommendation(dueGroup,listeningTasks,t+day+2).dueCount,2);
    assert.equal(listeningTasks[listeningRecommendation(dueGroup,listeningTasks,t+day+2).index].noticeId,listeningNotices[0].id);
    const simultaneous=[record(listeningTasks[2].id,1),{...record(listeningTasks[2].id,1,true,true),id:"listening-tie-help"}];
    assert.deepEqual(listeningRecommendation(simultaneous,listeningTasks,t+day+1),listeningRecommendation([...simultaneous].reverse(),listeningTasks,t+day+1));
    assert.equal(listeningRecommendation(simultaneous,listeningTasks,t+day+1).index,2);
    assert.equal(listeningRecommendation([record("unknown-task",1,false)],listeningTasks,t+day+1).dueCount,0);
    assert.equal(listeningRecommendation([record(listeningTasks[0].id,day*3,false)],listeningTasks,t+day).dueCount,0);
    assert.equal(listeningRecommendation([],[],t).index,0);

    const attempted = [...first, ...group.map((question, index) => record(question.id, 10 + index, index !== 0)), ...group.map((question, index) => record(question.id, 20 + index, true, true))];
    assert.equal(nextSkillTaskIndex(attempted, "listening", listeningTasks), 7, "三空通知重练不能跳过下一组未答信息");
    assert.equal(nextSkillTaskIndex([{ ...first[0], kind: "reading" }], "listening", listeningTasks), 0);
    for (const notice of listeningNotices) for (const question of notice.questions) for (const answer of question.answers) assert.equal(matchesEnglishAnswer(answer.toUpperCase() + "!", question.answers), true);
    assert.equal(matchesEnglishAnswer("4:00", listeningNotices[1].questions[0].answers), false, "旧时间不能替代变更后的时间");
    const wallet = listeningNotices.find(notice=>notice.id==="lost-wallet-office");
    const volunteers = listeningNotices.find(notice=>notice.id==="park-volunteers");
    for (const [question, wrong] of [[wallet.questions[0],"hall"],[wallet.questions[0],"library"],[wallet.questions[2],"money"],[volunteers.questions[0],"9:30"],[volunteers.questions[1],"hall"],[volunteers.questions[2],"bags"],[volunteers.questions[2],"glove"]]) assert.equal(matchesEnglishAnswer(wrong,question.answers),false);
    const previous = listeningTasks.slice(0,10).map((task,index)=>record(task.id,index));
    assert.equal(nextSkillTaskIndex(previous,"listening",listeningTasks),10);
    const stats = listeningProgress([...previous, record(previous[0].taskId,100,true,true), record("future-task",101), { ...record(previous[1].taskId,102), taskId: undefined }], listeningTasks);
    assert.deepEqual(stats,{ total: listeningTasks.length, attempted: previous.length, unassistedCorrect: previous.length-1 });
    const parallel = [record(listeningTasks[0].id,110),{...record(listeningTasks[0].id,110,true,true),id:"parallel-help"}];
    assert.deepEqual(listeningProgress(parallel,listeningTasks),listeningProgress([...parallel].reverse(),listeningTasks));
    assert.equal(listeningProgress(parallel,listeningTasks).unassistedCorrect,0);
    assert.deepEqual(listeningProgress([],listeningTasks),{total:listeningTasks.length,attempted:0,unassistedCorrect:0});

    assert.equal(nextSkillTaskIndex([...previous,...wallet.questions.map((question,index)=>record(question.id,20+index))],"listening",listeningTasks),13);

  }
  {
    const { clozeTexts, clozeTasks, clozeMatches, completedClozeSentence, clozeProgress, clozeRecommendation } = await load("cloze");
    const { readSkillRecords, nextSkillTaskIndex } = await load("skills");
    const { parseSnapshot } = await load("backup");
    const { mergeSnapshots } = await load("sync-merge");
    for (const text of clozeTexts) for (const blank of text.blanks) {
      for (const answer of blank.answers) {
        assert.equal(clozeMatches(blank, answer.toUpperCase() + "."), true);
        if (blank.initial) assert.equal(clozeMatches(blank, answer.slice(1).toUpperCase()), true);
      }
      assert.equal(clozeMatches(blank, "unrelated"), false);
      assert.equal(clozeMatches(blank, ""), false);
      assert.ok(!completedClozeSentence(text, blank.evidenceSentence).includes("{{"));
    }
    const records = clozeTasks.map((task, index) => ({ id: `cloze-${index}`, kind: "cloze", taskId: task.id, at: new Date(t + index).toISOString(), correct: true, assisted: false, text: task.modelAnswer }));
    assert.equal(readSkillRecords(JSON.stringify(records)).length, records.length);
    assert.equal(clozeRecommendation([],t).index,0);
    const dueRecord={...records[4],correct:false,at:new Date(t).toISOString()};
    assert.equal(clozeRecommendation([dueRecord],t+day-1).index,0);
    assert.equal(clozeRecommendation([dueRecord],t+day).index,4);
    assert.equal(clozeRecommendation([dueRecord],t+day).dueCount,1);
    assert.equal(clozeRecommendation([dueRecord,{...dueRecord,id:"cloze-fixed",at:new Date(t+1).toISOString(),correct:true}],t+day+1).dueCount,0);
    assert.equal(clozeRecommendation([{...dueRecord,taskId:"unknown-cloze"}],t+day).dueCount,0);
    const equalTime=[records[4],{...records[4],id:"cloze-equal-help",assisted:true}];
    assert.deepEqual(clozeRecommendation(equalTime,t+day+5),clozeRecommendation([...equalTime].reverse(),t+day+5));
    assert.equal(clozeRecommendation(equalTime,t+day+5).index,4);

    assert.ok(parseSnapshot({ "english-skills-v1": JSON.stringify(records) }));
    for (const patch of [{ taskId: "" }, { text: "" }, { text: "x".repeat(101) }, { correct: null }]) assert.equal(parseSnapshot({ "english-skills-v1": JSON.stringify([{ ...records[0], ...patch }]) }), null);
    const retried = [...records.slice(0, 4), ...records.slice(0, 4).map((record, index) => ({ ...record, id: record.id + "-retry", at: new Date(t + 20 + index).toISOString(), assisted: true }))];
    assert.equal(nextSkillTaskIndex(retried, "cloze", clozeTasks), 4);
    assert.deepEqual(clozeProgress(retried), { total: clozeTasks.length, attempted: 4, unassistedCorrect: 0 });
    const merged = mergeSnapshots({}, { "english-skills-v1": JSON.stringify(records.slice(0, 4)) }, { "english-skills-v1": JSON.stringify(records.slice(4)) });
    assert.equal(JSON.parse(merged["english-skills-v1"]).length, clozeTasks.length);
    assert.deepEqual(clozeProgress(JSON.parse(merged["english-skills-v1"])), { total: clozeTasks.length, attempted: clozeTasks.length, unassistedCorrect: clozeTasks.length });
  }
  {
    const { applyPassageChange, readPassageStateStrict, appendPassageCheck, readPassageChecksStrict } = await load("passages");
    const raw = state => JSON.stringify({ version: 1, progress: state });
    const at = new Date(t).toISOString();
    let state = applyPassageChange(null,"whose-bags",{listened:[0],recalled:{"0":"independent"}},at);
    state = applyPassageChange(raw(state),"packing-trip",{followed:[1]},at);
    state = applyPassageChange(raw(state),"whose-bags",{listened:[1],followed:[2],recalled:{"1":"hinted"},transferHelpUsed:true},at);
    assert.deepEqual(state["whose-bags"].listened,[0,1]);
    assert.deepEqual(state["whose-bags"].recalled,{"0":"independent","1":"hinted"});
    assert.deepEqual(state["packing-trip"].followed,[1]);
    state = applyPassageChange(raw(state),"whose-bags",{transfer:true,transferHelpUsed:false},at);
    assert.equal(state["whose-bags"].transferHelpUsed,true);
    assert.throws(()=>applyPassageChange(raw(state),"whose-bags",{listened:[4]},at));
    assert.throws(()=>applyPassageChange(raw(state),"future-passage",{},at));
    for (const invalid of ["", "broken", "[]", "null", raw({"future-passage":state["whose-bags"]}), '{"version":1,"progress":[]}']) assert.throws(()=>readPassageStateStrict(invalid));
    assert.deepEqual(readPassageStateStrict(null),{});
    const legacy = { ...state["whose-bags"] };delete legacy.transferHelpUsed;
    assert.equal(applyPassageChange(raw({"whose-bags":legacy}),"whose-bags",{transfer:true,transferHelpUsed:false},at)["whose-bags"].transferHelpUsed,undefined);
    const event = { id:"check-stable",passageId:"whose-bags",at,firstCorrect:true };
    const checks = appendPassageCheck(null,event);
    assert.deepEqual(appendPassageCheck(JSON.stringify(checks),{...event}),checks);
    assert.throws(()=>appendPassageCheck(JSON.stringify(checks),{...event,firstCorrect:false}));
    for(const invalid of ['{}','broken',JSON.stringify([{...event,firstCorrect:1}]),JSON.stringify([{...event,passageId:"future"}])]) assert.throws(()=>appendPassageCheck(invalid,event));
    const old = {passageId:"packing-trip",at,firstCorrect:false};
    assert.deepEqual(readPassageChecksStrict(JSON.stringify([old])),[old]);
    assert.equal(appendPassageCheck(JSON.stringify([old]),event).length,2);
  }
  {
    const {readSkillRecordsStrict,appendSkillRecord}=await load("skills");
    const {parseSnapshot}=await load("backup");
    const valid={id:"strict-skill",taskId:"after-school",kind:"listening",at:new Date(t).toISOString(),correct:true,assisted:false};
    assert.deepEqual(readSkillRecordsStrict(null),[]);
    assert.deepEqual(readSkillRecordsStrict(JSON.stringify([valid])),[valid]);
    assert.deepEqual(readSkillRecordsStrict(JSON.stringify([valid,{...valid}])),[valid,valid],"合法相同事实不自动修改旧存储");
    assert.equal(readSkillRecordsStrict(JSON.stringify([{...valid,taskId:undefined}])).length,1,"兼容旧无任务ID记录");
    for(const invalid of ['broken','null','{}',JSON.stringify([valid,{bad:true}]),JSON.stringify([valid,{...valid,correct:false}]),JSON.stringify([{...valid,kind:"future-kind"}]),JSON.stringify([{...valid,id:""}]),JSON.stringify([{...valid,at:2026}])]) {
      assert.throws(()=>readSkillRecordsStrict(invalid));
      assert.throws(()=>appendSkillRecord(invalid,{...valid,id:"new-valid"}));
    }
    assert.equal(parseSnapshot({"english-skills-v1":JSON.stringify([valid,{...valid,correct:false}])}),null);
    assert.ok(parseSnapshot({"english-skills-v1":JSON.stringify([valid,{...valid}])}));
    const reversed=Object.fromEntries(Object.entries(valid).reverse());
    assert.equal(appendSkillRecord(JSON.stringify([valid]),reversed).length,1);
  }
  {
    const {nextSkillTaskIndex}=await load("skills");
    const {writingTasks}=await load("skill-content");
    const versions=[0,1].map(index=>({id:"writing-version-"+index,kind:"writing",taskId:writingTasks[0].id,at:new Date(t+index).toISOString(),correct:null,assisted:false,text:"An original draft."}));
    assert.equal(nextSkillTaskIndex(versions,"writing",writingTasks),1,"同题多个版本不能跳过下一道未练写作任务");
  }
  let wb = bank.learnBankWord(bank.emptyWordBank(), bankId, t);
  assert.equal(bank.learnBankWord(wb, bankId, t + 1000).entries[bankId][1], t + day);
  assert.equal(bank.bankQueue(wb, t).some(entry => entry.id === bankId), false);
  wb = bank.reviewBankWord(wb, bankId, ["meaning-1", t + day, 0, 1, 0]);
  assert.equal(wb.entries[bankId][2], 1);
  assert.equal(bank.bankReviewKind(wb.entries[bankId]), 1);
  assert.deepEqual(bank.reviewBankWord(wb, bankId, ["meaning-1", t + day, 0, 1, 0]), wb);
  wb = bank.reviewBankWord(wb, bankId, ["spelling-2", t + 2 * day, 1, 1, 0]);
  assert.equal(wb.entries[bankId][2], 2);
  assert.equal(wb.entries[bankId][1], t + 5 * day);
  wb = bank.reviewBankWord(wb, bankId, ["meaning-3", t + 5 * day, 0, 1, 0]);
  assert.equal(wb.entries[bankId][2], 3);
  assert.equal(wb.entries[bankId][4].length, 2);
  assert.equal(wb.entries[bankId][1], t + 12 * day);
  assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry => entry.term === "January"), "january"), false);
  assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry => entry.term === "January"), " January "), true);
  assert.deepEqual(bank.readWordBank(JSON.stringify(wb)), wb);
  const assistedBank = bank.reviewBankWord(wb, bankId, ["help-4", t + 12 * day, 1, 1, 1]);
  assert.equal(assistedBank.entries[bankId][2], 0);
  assert.equal(assistedBank.entries[bankId][3], 0);
  assert.equal(bank.readWordBank('{"version":1,"entries":{"unknown":[]},"days":[]}'), null);
  {
    const { parseSnapshot } = await load("backup");
    const { mergeSnapshots, SyncConflict } = await load("sync-merge");
    const snapshot = value => ({ "english-wordbank-v1": JSON.stringify(value) });
    assert.ok(parseSnapshot(snapshot(wb)));
    assert.equal(parseSnapshot({ "english-wordbank-v1": "{}" }), null);
    const parallel = bank.learnBankWord(bank.emptyWordBank(), bank.wordBankEntries[1].id, t);
    const merged = JSON.parse(mergeSnapshots({}, snapshot(wb), snapshot(parallel))["english-wordbank-v1"]);
    assert.equal(Object.keys(merged.entries).length, 2);
    const conservative = JSON.parse(mergeSnapshots({}, snapshot(wb), snapshot(assistedBank))["english-wordbank-v1"]);
    assert.equal(conservative.entries[bankId][2], 0);
    assert.equal(conservative.entries[bankId][1], Math.min(wb.entries[bankId][1], assistedBank.entries[bankId][1]));
    const altered = structuredClone(wb);
    altered.entries[bankId][4][0][3] = 0;
    assert.throws(() => mergeSnapshots({}, snapshot(wb), snapshot(altered)), SyncConflict);
    const early = bank.reviewBankWord(wb, bankId, ["early", t + 6 * day, 1, 1, 0]);
    assert.equal(early.entries[bankId][2], 3);
    assert.equal(early.entries[bankId][1], wb.entries[bankId][1]);
  }
  {
    const { recommendPassage, linkedWordCount } = await load("passage-recommendation");
    const mother = bank.wordBankEntries.find(entry => entry.term === "mother");
    const learned = bank.learnBankWord(bank.emptyWordBank(), mother.id, t);
    assert.equal(recommendPassage({}, {}, undefined, learned, t).id, "family-reading");
    assert.equal(linkedWordCount("family-reading", learned), 1);
    assert.equal(recommendPassage({}, {}, "school-team", learned, t).id, "school-team");
    assert.equal(recommendPassage({ "library": { dueAt: new Date(t - 1).toISOString() } }, {}, undefined, learned, t).id, "library");
    assert.notEqual(recommendPassage({ "family-reading": { transfer: true } }, {}, undefined, learned, t).id, "family-reading");
    assert.equal(learned.entries[mother.id][3], 0, "推荐短文不把学过误记为独立掌握");
  }
  {
    const ids = bank.wordBankEntries.map(entry => entry.id);
    const fullSizeSample = { version: 1, entries: Object.fromEntries(ids.map((id, index) => [id, [t, t + day, 1, 1, [[`11111111-1111-1111-1111-${String(index).padStart(12, "0")}`, t - 1000, 0, 1, 0], [`22222222-2222-2222-2222-${String(index).padStart(12, "0")}`, t, 1, 1, 0]]]])), days: Array.from({length: 4000}, (_, index) => new Date(t - index * day).toISOString().slice(0, 10)) };
    assert.ok(JSON.stringify(fullSizeSample).length < 400000, "当前全部词卡的常规UUID检查记录与4000学习日应能容纳在单键限制内；此为容量估算，不代表学生掌握");
    assert.equal(Object.keys(bank.readWordBank(JSON.stringify(fullSizeSample)).entries).length,bank.wordBankEntries.length,"全部现有来源词卡的容量样本须能按正式规则读取");
    const continued=bank.learnBankWord(fullSizeSample,ids[0],t+day);
    assert.equal(continued.days.length,4000);
    assert.equal(continued.days.at(-1),new Date(t+day).toISOString().slice(0,10));
    assert.equal(continued.days.includes(new Date(t-3999*day).toISOString().slice(0,10)),false);
    assert.ok(bank.readWordBank(JSON.stringify(continued)),"达到学习日上限后继续学习仍须生成合法记录");
    assert.equal(Object.keys(continued.entries).length,ids.length);

    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry => entry.term === "red"), "RED"), true);
  }
  {
    const ids = Object.fromEntries(bank.wordBankEntries.filter(entry => ["mother", "father", "red"].includes(entry.term)).map(entry => [entry.term, entry.id]));
    const fixture = {version:1,entries:{[ids.mother]:[t-1,t,0,0,[]],[ids.father]:[t-1,t+day,1,1,[]],[ids.red]:[t-1,t-1,3,1,[]]},days:[]};
    const stats = bank.bankProgress(fixture,t);
    assert.deepEqual(stats, {total:bank.wordBankEntries.length,started:3,unseen:bank.wordBankEntries.length-3,working:2,consolidated:1,due:2,nextDue:t+day});
    assert.equal(bank.filterBankEntries(fixture,t,"due").length,2);
    assert.equal(bank.filterBankEntries(fixture,t,"working").length,2);
    assert.equal(bank.filterBankEntries(fixture,t,"unseen").length,bank.wordBankEntries.length-3);
    assert.equal(bank.filterBankEntries(fixture,t,"all","颜色","RED")[0].id,ids.red);
    assert.equal(bank.filterBankEntries(fixture,t,"working","颜色","红色").length,0);
    assert.match(bank.bankStageText(fixture.entries[ids.father]), /下一次练拼写/);
    assert.match(bank.bankStageText(fixture.entries[ids.red]), /继续间隔复习/);
    assert.equal(bank.bankProgress(bank.emptyWordBank(),t).nextDue,null);
  }
  {
    const { vocabularyForSentence } = await load("sentence-support");
    assert.match(vocabularyForSentence("We lay a cloth on the table.").find(item=>item.word==="lay").meaning,/及物/);
    assert.match(vocabularyForSentence("Our group gets ready to read.").find(item=>item.word==="gets").meaning,/准备/);
    assert.equal(vocabularyForSentence("We pick a dish to share.").find(item=>item.word==="dish").meaning,"一道菜");

    assert.match(vocabularyForSentence("A walk helps me relax.").find(item=>item.word==="walk").meaning,/名词/);
    assert.match(vocabularyForSentence("I have trouble with this word.").find(item=>item.word==="with").meaning,/有困难/);

    const { meaningChoices } = await load("vocabulary-profile");
    const have = vocabularyForSentence("I have bread and milk.").find(item => item.word === "have");
    assert.match(have.meaning, /吃、喝/);
    assert.ok(meaningChoices("have", have.meaning).includes(have.meaning));
    assert.match(vocabularyForSentence("My father has a book.").find(item => item.word === "has").meaning, /有/);
  }
  {
    const { checkShortAnswer, shortAnswerTasks, shortAnswerPlan, shortAnswerProgress } = await load("short-answer");
    const { readSkillRecords, appendSkillRecord } = await load("skills");
    const { parseSnapshot } = await load("backup");
    for (const task of shortAnswerTasks) for (const question of task.questions) {
      assert.equal(checkShortAnswer(question.answers, question.modelAnswer), "matched");
      assert.equal(checkShortAnswer(question.answers, "not " + question.modelAnswer), "needs-review");
    }
    const room = shortAnswerTasks.find(task => task.id === "art-room-sign");
    assert.equal(checkShortAnswer(room.questions[0].answers, "Room 201."), "needs-review");
    const card = shortAnswerTasks.find(task => task.id === "book-reminder-card");
    assert.equal(checkShortAnswer(card.questions[0].answers, "The reader's name."), "needs-review");
    assert.equal(checkShortAnswer(card.questions[0].answers, "The return date and the reader's name."), "matched");
    assert.equal(checkShortAnswer(["by bus"], " BY   BUS! "), "matched");
    assert.equal(checkShortAnswer(["by bus"], "They do not travel by bus."), "needs-review");
    assert.equal(checkShortAnswer(["animals"], "The story describes animals."), "needs-review");
    const task=shortAnswerTasks[0], question=task.questions[0];
    const record={id:"sa-1",kind:"short-answer",taskId:task.id,questionId:question.id,roundId:"round-1",answerCheck:"matched",at:new Date(t).toISOString(),correct:true,assisted:false,text:question.modelAnswer};
    assert.equal(readSkillRecords(JSON.stringify([record])).length,1);
    const initial=appendSkillRecord(null,record);
    assert.equal(appendSkillRecord(JSON.stringify(initial),Object.fromEntries(Object.entries(record).reverse())).length,1);
    assert.throws(()=>appendSkillRecord(JSON.stringify(initial),{...record,text:"changed"}));
    assert.equal(shortAnswerPlan(initial).index,1);
    const progressPending = { ...record, id: "sa-pending-progress", at: new Date(t+100).toISOString(), correct: null, answerCheck: "needs-review" };
    const goals = shortAnswerProgress([progressPending, record, { ...record, id: "future-task", taskId: "unknown-task", at: new Date(t+1000).toISOString() }, { ...record, id: "future-question", questionId: "unknown-question", at: new Date(t+2000).toISOString() }]);
    assert.equal(goals[0].attempted,1);assert.equal(goals[0].needsReview,1);assert.equal(goals[0].unassistedMatched,0);
    for(const goal of goals)assert.equal(goal.unattempted+goal.needsReview+goal.assistedMatched+goal.unassistedMatched,goal.total);
    const tie = [record, { ...record, id: "sa-assisted", assisted: true }];
    assert.deepEqual(shortAnswerProgress(tie),shortAnswerProgress([...tie].reverse()));
    assert.equal(shortAnswerProgress(tie)[0].assistedMatched,1);
    const unknown = { ...record, id: "unknown-newest", taskId: "unknown-task", at: new Date(t+1000).toISOString() };
    assert.equal(shortAnswerPlan([...initial,unknown]).index,1);

    const complete=task.questions.map((question,index)=>({...record,id:`sa-${index}`,questionId:question.id,at:new Date(t+index).toISOString()}));
    assert.equal(shortAnswerPlan(complete).task.id,shortAnswerTasks[1].id);
    assert.ok(parseSnapshot({"english-skills-v1":JSON.stringify([record])}));
    assert.equal(parseSnapshot({"english-skills-v1":JSON.stringify([{...record,answerCheck:"needs-review"}])}),null);
    assert.equal(readSkillRecords(JSON.stringify([{...record,roundId:undefined}])).length,0);
    const {mergeSnapshots}=await load("sync-merge");
    const pending={...record,id:"sa-pending",questionId:task.questions[1].id,answerCheck:"needs-review",correct:null,text:"The story describes animals."};
    const merged=mergeSnapshots({}, {"english-skills-v1":JSON.stringify([record])}, {"english-skills-v1":JSON.stringify([pending])});
    assert.equal(JSON.parse(merged["english-skills-v1"]).length,2);
    assert.equal(JSON.parse(merged["english-skills-v1"]).find(item=>item.id === pending.id).correct,null);
    const {newLearningId}=await load("id");
    const original=Object.getOwnPropertyDescriptor(globalThis.crypto,"randomUUID");
    try {
      Object.defineProperty(globalThis.crypto,"randomUUID",{value:undefined,configurable:true});
      const values=new Set(Array.from({length:100},()=>newLearningId()));
      assert.equal(values.size,100);assert.ok([...values].every(id=>/^[a-f0-9]{32}$/.test(id)));
    } finally {if(original) Object.defineProperty(globalThis.crypto,"randomUUID",original); else delete globalThis.crypto.randomUUID;}
  }
  {
    const my = bank.wordBankEntries.find(entry => entry.term === "my");
    assert.equal(bank.bankSpellingContext(my).en, "This is ____ bag.");
    assert.equal(bank.bankSpelling(my, "mine"), false);
    const article=bank.wordBankEntries.find(entry=>entry.term === "a");
    assert.equal(bank.bankSpellingContext(article).en,"I have ____ book.");
    const pronoun=bank.wordBankEntries.find(entry=>entry.term === "I");
    assert.equal(bank.bankSpelling(pronoun,"i"),false);
    assert.equal(bank.bankSpellingContext(pronoun).en,"____ am a student.");
    for(const entry of bank.wordBankEntries) assert.ok(bank.bankSpellingContext(entry),`拼写上下文缺少目标词 ${entry.term}`);
    for(const term of ["a.m.","p.m."]) {
      const entry=bank.wordBankEntries.find(item=>item.term===term);
      assert.ok(bank.bankSpellingContext(entry).en.includes("____"));
      assert.match(bank.bankSpellingInstruction(entry),/点号/);
      const embedded={...entry,sentences:entry.sentences.map(sentence=>({...sentence,en:sentence.en.replaceAll(term,"x"+term+"y")}))};
      assert.equal(bank.bankSpellingContext(embedded),null,"不能挖空其他字母串内部的缩写");
    }

  }
  {
    const maths=bank.wordBankEntries.find(entry=>entry.term==="maths");
    for(const spelling of ["maths","mathematics","math"]) assert.equal(bank.bankSpelling(maths,spelling),true);
    const theatre=bank.wordBankEntries.find(entry=>entry.term==="theatre");
    assert.equal(bank.bankSpelling(theatre,"theater"),true);
    const shirt=bank.wordBankEntries.find(entry=>entry.term==="T-shirt");
    assert.equal(bank.bankSpelling(shirt,"T-shirt"),true);
    assert.equal(bank.bankSpelling(shirt,"Tshirt"),false);
    assert.equal(bank.bankSpelling(shirt,"t-shirt"),false);
    assert.match(bank.bankSpellingHint(shirt),/6/);
    assert.equal(bank.bankSpellingContext(shirt).en,"My ____ is blue.");
    const english=bank.wordBankEntries.find(entry=>entry.term==="English");
    assert.equal(bank.bankSpelling(english,"english"),false);
    assert.match(bank.bankSpellingHint(maths),/4、5、11/);
  }
  {
    for(const entry of bank.wordBankEntries) {
      const choices=bank.bankMeaningChoices(entry);
      assert.equal(choices.length,3);
      assert.equal(new Set(choices).size,3);
      assert.ok(choices.includes(entry.meaning));
    }
    const gift=bank.wordBankEntries.find(entry=>entry.term === "gift");
    const present=bank.wordBankEntries.find(entry=>entry.term === "present");
    assert.equal(gift.meaning,present.meaning);
    assert.equal(bank.bankMeaningChoices(gift).filter(meaning=>meaning===gift.meaning).length,1);
    const arrive=bank.wordBankEntries.find(entry=>entry.term === "arrive");
    const reach=bank.wordBankEntries.find(entry=>entry.term === "reach");
    assert.ok(!bank.bankMeaningChoices(arrive).includes(reach.meaning));
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "neighbour"),"neighbor"),true);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "bike"),"bicycle"),true);
  }
  {
    const { recommendPassage }=await load("passage-recommendation");
    const { vocabularyForSentence }=await load("sentence-support");
    for(const [term,expected] of [["neighbour","kind-neighbour"],["team","team-game"],["gift","gift-shop"],["station","museum-bus"],["nurse","nurse-role"],["health","health-walk"],["bowl","salad-lunch"],["recycle","recycling-actions"],["app","laptop-learning"],["dictionary","dictionary-notes"],["project","team-play"],["mine","whose-bags"],["passport","packing-trip"],["nervous","speech-confidence"],["trouble","word-help"],["carry","reading-corner-setup"],["menu","shared-meal"]]) {
      const entry=bank.wordBankEntries.find(entry=>entry.term===term);
      const learned=bank.learnBankWord(bank.emptyWordBank(),entry.id,t);
      assert.equal(recommendPassage({}, {}, undefined,learned,t).id,expected);
      assert.equal(learned.entries[entry.id][3],0);
    }
    assert.equal(vocabularyForSentence("I want to be helpful like him.").find(item=>item.word === "like").meaning,"像……一样");
    assert.equal(vocabularyForSentence("I take a deep breath after my walk.").find(item=>item.word === "walk").meaning,"散步（名词）");
    assert.equal(vocabularyForSentence("Walking gives me energy.").find(item=>item.word === "energy").meaning,"精力；活力");
    assert.equal(vocabularyForSentence("I share the note with my class.").find(item=>item.word === "class").meaning,"班里的同学；全班");
    assert.equal(vocabularyForSentence("Our project is a short play.").find(item=>item.word === "play").meaning,"戏剧；短剧（名词）");
    assert.equal(vocabularyForSentence("I like basketball.").find(item=>item.word === "like").meaning,"喜欢");
    assert.match(vocabularyForSentence("We perform the play for our class.").find(item=>item.word === "class").meaning,/同学/);
    assert.match(vocabularyForSentence("I pay for the gift and say thank you.").find(item=>item.word === "for").meaning,/付款/);
  }
  {
    const modal = bank.wordBankEntries.find(entry=>entry.term === "may");
    const month = bank.wordBankEntries.find(entry=>entry.term === "May");
    assert.notEqual(modal.id,month.id);
    assert.equal(bank.bankSpellingContext(modal).en,"It ____ rain tomorrow.");
    const learned = bank.learnBankWord(bank.emptyWordBank(),modal.id,t);
    assert.equal(learned.entries[month.id],undefined);
    assert.equal(learned.entries[modal.id][3],0);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "favourite"),"favorite"),true);
  }
  {
    const practice = bank.wordBankEntries.find(entry=>entry.term === "practice");
    assert.equal(bank.bankSpelling(practice, "practise"), false);
    assert.equal(bank.bankSpelling(practice, "practice"), true);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "dialogue"), "dialog"), true);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "organise"), "organize"), true);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term === "scissors"), "scissor"), false);
    for(const [term,answer,correct] of [["emperor","empress",false],["prince","princess",false],["kung fu","kung fu",true],["kung fu","kungfu",false],["worse","worst",false],["worst","worse",false],["safety","safe",false],["teenage","teenager",false],["simple","simply",false],["wise","wisely",false],["value","worth",false],["firework","fireworks",false],["hero","heroes",false]]) assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),answer),correct);

    for(const [term,answer,correct] of [["ad","advertisement",true],["programme","program",true],["grey","gray",true],["Christmas","Christmas",true],["Christmas","christmas",false],["a.m.","a.m.",true],["a.m.","A.M.",true],["a.m.","am",false],["p.m.","pm",false],["medium","media",false],["postman","postmen",false],["raise","rise",false],["rise","raise",false],["loss","lost",false],["produce","product",false],["poor","rich",false]]) assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),answer),correct);

    for(const [term,answer,correct] of [["honour","honor",true],["humour","humor",true],["gym","gymnasium",true],["Olympic","Olympic",true],["Olympic","olympic",false],["gentleman","gentlemen",false],["host","hostess",false],["congratulation","congratulations",false],["volunteer","voluntary",false],["news","new",false],["housework","houseworks",false],["receive","refuse",false]]) assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),answer),correct);

    for(const [term,answer,correct] of [["towards","toward",true],["somebody","someone",true],["according to","according  to",true],["according to","according",false],["hardly","hard",false],["aloud","loudly",false],["quick","quickly",false],["recent","recently",false],["asleep","sleep",false]]) assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),answer),correct);

    for (const [term, wrong] of [["cross","across"],["lay","lie"],["push","pull"],["dining","dinner"],["everyday","every day"],["knowledge","knowledges"],["instruction","instructions"]]) assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),wrong),false);

    for (const [term, answer, correct] of [["realise","realize",true],["recognise","recognize",true],["pride","proud",false],["proud","pride",false],["satisfy","satisfied",false],["disappoint","disappointed",false],["confidence","confident",false]]) {
      assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term===term),answer),correct);
    }

  }
  {
    const basic=bank.wordBankEntries.find(entry=>entry.foundation);
    const advanced=bank.wordBankEntries.find(entry=>!entry.foundation);
    assert.ok(bank.bankQueue(bank.emptyWordBank(),t).every(entry=>entry.foundation));
    const old=bank.learnBankWord(bank.emptyWordBank(),advanced.id,t-2*day);
    assert.equal(bank.bankQueue(old,t)[0].id,advanced.id);
    const allBasics={version:1,entries:Object.fromEntries(bank.wordBankEntries.filter(entry=>entry.foundation).map(entry=>[entry.id,[t,t+day,0,0,[]]])),days:[]};
    assert.ok(bank.bankQueue(allBasics,t).every(entry=>!entry.foundation));
    assert.deepEqual(bank.bankFoundationProgress(bank.emptyWordBank()),{total:524,started:0,consolidated:0});
    assert.equal(bank.bankFoundationProgress(allBasics).started,524);
    const clock=bank.wordBankEntries.find(entry=>entry.term==="o'clock");
    assert.equal(bank.bankSpelling(clock,"o’clock"),true);
    assert.equal(bank.bankSpelling(clock,"oclock"),false);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term==="its"),"it's"),false);
    const ice=bank.wordBankEntries.find(entry=>entry.term==="ice cream");
    assert.equal(bank.bankSpelling(ice," ice   cream "),true);
    assert.equal(bank.bankSpelling(ice,"icecream"),false);
    assert.match(bank.bankSpellingHint(ice),/2/);
    const mr=bank.wordBankEntries.find(entry=>entry.term==="Mr");
    assert.equal(bank.bankSpelling(mr,"Mr."),true);
    assert.equal(bank.bankSpelling(mr,"mr"),false);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term==="PE"),"physical education"),true);
    assert.equal(bank.bankSpelling(bank.wordBankEntries.find(entry=>entry.term==="TV"),"television"),true);
    const missVerb=bank.wordBankEntries.find(entry=>entry.term==="miss"),missTitle=bank.wordBankEntries.find(entry=>entry.term==="Miss");
    assert.notEqual(missVerb.id,missTitle.id);
    assert.equal(bank.learnBankWord(bank.emptyWordBank(),missVerb.id,t).entries[missTitle.id],undefined);
  }
  const { diagnosticLessons, recommendedLesson, lessonQuestions } =
    await load("curriculum");
  const { readGrammarCursor } = await load("grammar-session");
  const { questionWords } = await load("question-support");
  assert.deepEqual(
    questionWords("I like it. I like it!").map((word) => word.word),
    ["I", "like", "it"],
  );
  assert.ok(questionWords("at nine o'clock").every((word) => word.meaning));
  assert.equal(questionWords("unlistedword")[0].meaning, null);

  const { normalizeEnglishAnswer, matchesEnglishAnswer } = await load("answers");
  const { lessons } = await load("content");
  const { parseSnapshot, captureSnapshot, restoreSnapshot } =
    await load("backup");
  const { switchLocalOwner, localOwner } = await load("identity");
  const { mergeSnapshots, sameSnapshot, serverSyncSnapshot } =
    await load("sync-merge");
  {
    const { readPassageState } = await load("passages");
    const record = { listened: [], followed: [], recalled: {}, transfer: true, updatedAt: "2026-11-22T00:00:00Z", dueAt: null };
    const snapshot = value => ({ "english-passages-v1": JSON.stringify({ version: 1, progress: { "whose-bags": value } }) });
    const readMerged = (left, right) => JSON.parse(mergeSnapshots(snapshot({ ...record, transfer: false }), snapshot(left), snapshot(right))["english-passages-v1"]).progress["whose-bags"];
    for (const hint of [undefined, true, false]) {
      const value = { ...record, ...(hint === undefined ? {} : { transferHelpUsed: hint }) };
      assert.deepEqual(readPassageState(snapshot(value)["english-passages-v1"])["whose-bags"], value);
      assert.ok(parseSnapshot(snapshot(value)), "备份保留换词提示事实");
    }
    for (const hint of ["true", 1, null, {}]) assert.equal(parseSnapshot(snapshot({ ...record, transferHelpUsed: hint })), null);
    assert.equal(parseSnapshot(snapshot({ ...record, transfer: false, transferHelpUsed: false })), null);
    assert.equal(readMerged({ ...record, transferHelpUsed: false }, { ...record, transferHelpUsed: true }).transferHelpUsed, true);
    assert.equal(readMerged({ ...record, transferHelpUsed: true }, { ...record, transferHelpUsed: false }).transferHelpUsed, true);
    assert.equal(readMerged(record, { ...record, transferHelpUsed: false }).transferHelpUsed, undefined);
    assert.equal(readMerged({ ...record, transferHelpUsed: false }, record).transferHelpUsed, undefined);
    assert.equal(readMerged({ ...record, transfer: false, transferHelpUsed: true }, record).transferHelpUsed, true);
    assert.equal(readMerged({ ...record, transfer: false }, { ...record, transferHelpUsed: false }).transferHelpUsed, false);
  }
  const vocab = (word, at) => ({
    "english-vocabulary-v1": JSON.stringify({
      [word]: { status: "checked", at, level: 1 },
    }),
  });
  const mergedWords = mergeSnapshots(
    {},
    vocab("join", "2026-11-21T00:00:00Z"),
    vocab("team", "2026-11-22T00:00:00Z"),
  );
  assert.deepEqual(
    Object.keys(JSON.parse(mergedWords["english-vocabulary-v1"])),
    ["join", "team"],
  );
  assert.ok(
    sameSnapshot(
      mergeSnapshots(mergedWords, mergedWords, mergedWords),
      mergedWords,
    ),
  );
  assert.deepEqual(serverSyncSnapshot(mergedWords, {}), mergedWords);
  assert.equal(
    parseSnapshot({
      "english-vocabulary-v1": JSON.stringify({
        join: { status: "checked", at: "2026-11-22", reviews: "bad" },
      }),
    }),
    null,
  );
  const { emptyState, recordAttempt, readState } = await load("progress");
  const eventA = {
    id: "sync-a",
    lessonId: "since-for",
    mode: "practice",
    at: "2026-11-20T00:00:00Z",
    correct: 2,
    total: 2,
    hinted: false,
  };
  const eventB = {
    ...eventA,
    id: "sync-b",
    lessonId: "decide",
    at: "2026-11-21T00:00:00Z",
  };
  const grammarSnapshot = (state) => ({
    "english-learning-v1": JSON.stringify(state),
  });
  const twoDevices = mergeSnapshots(
    {},
    grammarSnapshot(recordAttempt(emptyState, eventA)),
    grammarSnapshot(recordAttempt(emptyState, eventB)),
  );
  const combined = JSON.parse(twoDevices["english-learning-v1"]);
  assert.equal(combined.attempts.length, 2);
  assert.equal(combined.progress["since-for"].level, 1);
  assert.equal(combined.progress.decide.level, 1);
  assert.throws(
    () =>
      mergeSnapshots(
        {},
        grammarSnapshot(recordAttempt(emptyState, eventA)),
        grammarSnapshot(recordAttempt(emptyState, { ...eventA, correct: 0 })),
      ),
    /部分学习记录/,
  );
  const parallelWord = mergeSnapshots(
    {},
    vocab("join", "2026-11-21T00:00:00Z"),
    {
      "english-vocabulary-v1": JSON.stringify({
        join: { status: "learning", at: "2026-11-22T00:00:00Z", level: 0 },
      }),
    },
  );
  assert.equal(JSON.parse(parallelWord["english-vocabulary-v1"]).join.level, 0);
  assert.equal(
    JSON.parse(parallelWord["english-vocabulary-v1"]).join.status,
    "learning",
  );

  const {
    readVocabularyProfile,
    recordWordLearning,
    recordWordExposure,
    recordWordReview,
    nextUnfamiliarIndex,
  } = await load("vocabulary-profile");
  {
    const { readVocabularyProfileStrict } = await load("vocabulary-profile");
    const { parseSnapshot } = await load("backup");
    const minimal = { like: { status: "learning", at: "2026-11-20T00:00:00Z" } };
    assert.equal(readVocabularyProfileStrict(JSON.stringify(minimal)).like.level, 0);
    const review = { id: "strict-vocab", at: "2026-11-22T00:00:00Z", correct: true };
    const valid = { like: { ...minimal.like, reviews: [review] } };
    assert.equal(readVocabularyProfileStrict(JSON.stringify(valid)).like.reviews.length, 1);
    assert.ok(parseSnapshot({ "english-vocabulary-v1": JSON.stringify(valid) }));
    for (const invalid of ["{broken", "[]", JSON.stringify({ unknown_future_word: minimal.like }), JSON.stringify({ like: { ...minimal.like, level: 9 } }), JSON.stringify({ like: { ...minimal.like, dueAt: "bad-date" } }), JSON.stringify({ like: { ...minimal.like, reviews: [review, { ...review, correct: false }] } }), JSON.stringify({ like: { ...minimal.like, reviews: [{ ...review, id: "" }] } }), JSON.stringify({ ...valid, i: { ...minimal.like, reviews: [review] } })]) {
      assert.throws(() => readVocabularyProfileStrict(invalid));
      assert.equal(parseSnapshot({ "english-vocabulary-v1": invalid }), null);
    }
    assert.deepEqual(recordWordReview(valid, "like", review), valid);
    assert.throws(() => recordWordReview(valid, "like", { ...review, correct: false }));
  }
  const firstExposure = recordWordExposure({}, "like", "2026-11-20T00:00:00Z");
  const repeatedExposure = recordWordExposure(
    firstExposure,
    "like",
    "2026-11-22T00:00:00Z",
  );
  assert.equal(repeatedExposure.like.status, "learning");
  assert.equal(repeatedExposure.like.level, 0);
  assert.equal(repeatedExposure.like.dueAt, firstExposure.like.dueAt);
  assert.deepEqual(repeatedExposure.like.reviews, []);
  const independentlyChecked = recordWordLearning(
    {},
    "like",
    "checked",
    "2026-11-20T00:00:00Z",
  );
  assert.equal(
    recordWordExposure(independentlyChecked, "like", "2026-11-22T00:00:00Z"),
    independentlyChecked,
  );
  const { learningSummary } = await load("summary");
  const { readSkillRecords } = await load("skills");
  const { readCursor } = await load("passages");
  const attempt = {
    id: "first",
    lessonId: "since-for",
    mode: "practice",
    at: "2026-11-22T00:00:00Z",
    correct: 2,
    total: 2,
    hinted: false,
  };
  const state = recordAttempt(emptyState, attempt);
  assert.equal(state.progress["since-for"].level, 1);
  assert.equal(recordAttempt(state, attempt).attempts.length, 1);
  assert.deepEqual(readState(JSON.stringify(state)), state);
  assert.deepEqual(readState("broken"), emptyState);
  const early = recordAttempt(state, {
    ...attempt,
    id: "early",
    mode: "review",
  });
  assert.deepEqual(early.progress, state.progress);
  const delayed = recordAttempt(state, {
    ...attempt,
    id: "delayed",
    mode: "review",
    at: "2026-11-23T00:00:00Z",
  });
  assert.equal(delayed.progress["since-for"].level, 2);
  assert.equal(
    recordAttempt(delayed, { ...attempt, id: "wrong", correct: 0, at: "2026-11-23T01:00:00Z" }).progress[
      "since-for"
    ].level,
    0,
  );
  for(const correct of [0,2]) assert.throws(()=>recordAttempt(delayed,{...attempt,id:`stale-${correct}`,correct}),/已有较新的专项结果/);
  assert.deepEqual(recordAttempt(delayed,attempt),delayed,"原已保存ID重试仍幂等，不因后来出现新记录而失败");
  assert.equal(recordAttempt(delayed,{...attempt,id:"old-diagnosis",mode:"diagnostic"}).attempts.length,3);
  assert.equal(recordAttempt(delayed,{...attempt,id:"other-lesson-old",lessonId:"decide"}).progress.decide.level,1);
  const backdated={...delayed,attempts:[...delayed.attempts,{...attempt,id:"late-old-failure",correct:0}]};
  const stableSnapshot=grammarSnapshot(delayed),oldSnapshot=grammarSnapshot(backdated);
  assert.throws(()=>mergeSnapshots(stableSnapshot,stableSnapshot,oldSnapshot),/部分学习记录/);
  assert.throws(()=>mergeSnapshots(stableSnapshot,oldSnapshot,stableSnapshot),/部分学习记录/);
  assert.deepEqual(JSON.parse(stableSnapshot["english-learning-v1"]),delayed,"合并拒绝不会修改输入快照");
  let profile = readVocabularyProfile(
    JSON.stringify({ like: { status: "checked", at: "2026-11-20T00:00:00Z" } }),
  );
  assert.equal(profile.like.dueAt, "2026-11-21T00:00:00.000Z");
  const review = { id: "one", at: "2026-11-22T00:00:00Z", correct: true };
  profile = recordWordReview(profile, "like", review);
  assert.equal(profile.like.level, 1);
  assert.deepEqual(recordWordReview(profile, "like", review), profile);
  assert.equal(
    recordWordReview(profile, "like", { ...review, id: "early" }).like.dueAt,
    profile.like.dueAt,
  );
  assert.equal(
    recordWordLearning(profile, "like", "self-known", review.at).like.status,
    "checked",
  );
  const forgotten = recordWordLearning(profile, "like", "learning", review.at);
  assert.equal(forgotten.like.status, "learning");
  assert.equal(forgotten.like.level, 0);
  assert.equal(forgotten.like.reviews.length, profile.like.reviews.length);
  const next = recordWordReview(profile, "like", {
    ...review,
    id: "next",
    at: "2026-11-23T00:00:00Z",
  });
  assert.equal(next.like.level, 2);
  assert.equal(
    recordWordReview(next, "like", { ...review, id: "wrong", correct: false })
      .like.status,
    "learning",
  );
  const cursor = {
    passageId: "school-team",
    sentenceIndex: 0,
    stage: 5,
    firstCheckCorrect: false,
    revealed: false,
    firstWord: false,
  };
  assert.deepEqual(readCursor(JSON.stringify(cursor)), cursor);
  assert.equal(readCursor(JSON.stringify({ ...cursor, stage: 99 })), null);
  assert.equal(readCursor(JSON.stringify({ ...cursor, wordIndex: 99 })), null);
  assert.equal(
    readCursor(JSON.stringify({ ...cursor, firstCheckCorrect: "bad" })),
    null,
  );
  assert.equal(
    nextUnfamiliarIndex(
      [{ word: "like" }],
      {
        like: {
          status: "checked",
          at: review.at,
          dueAt: "2026-11-23T00:00:00Z",
        },
      },
      0,
      Date.parse(review.at),
    ),
    -1,
  );
  assert.equal(
    nextUnfamiliarIndex(
      [{ word: "like" }],
      { like: { status: "learning", at: review.at } },
      0,
      Date.parse(review.at),
    ),
    0,
  );
  assert.equal(
    nextUnfamiliarIndex(
      [{ word: "like" }],
      { like: { status: "learning", at: review.at } },
      0,
      Date.parse(review.at),
      ["like"],
    ),
    -1,
  );
  assert.equal(
    nextUnfamiliarIndex([{ word: "like" }], {}, 0, Date.parse(review.at), [
      "like",
    ]),
    0,
  );
  assert.equal(
    readCursor(JSON.stringify({ ...cursor, introducedWords: ["unrelated"] })),
    null,
  );
  assert.equal(
    readCursor(JSON.stringify({ ...cursor, introducedWords: ["i", "i"] })),
    null,
  );
  assert.deepEqual(
    readCursor(JSON.stringify({ ...cursor, introducedWords: ["i"] }))
      .introducedWords,
    ["i"],
  );
  assert.deepEqual(readSkillRecords('[{"kind":"writing","text":3}]'), []);
  const summary = learningSummary(
    {
      getItem: (key) =>
        key === "english-learning-v1" ? JSON.stringify(state) : null,
    },
    Date.parse(review.at),
  );
  for (const key of ["english-wordbank-v1", "english-learning-v1", "english-vocabulary-v1", "english-passages-v1", "english-skills-v1"]) assert.throws(() => learningSummary({ getItem: name => name === key ? "{broken" : null }, t));
  {
    const record = { id: "summary-duplicate", kind: "reading", taskId: "basketball-place", at: "2026-11-21T16:20:00Z", correct: true, assisted: true };
    const duplicate = learningSummary({ getItem: key => key === "english-skills-v1" ? JSON.stringify([record, record]) : null }, Date.parse("2026-11-21T16:30:00Z"));
    assert.equal(duplicate.skillsCompleted, 1);assert.equal(duplicate.events.length, 1);assert.equal(duplicate.gradedQuestions, 1);
    assert.equal(duplicate.events[0].detail, "本次答对 · 使用帮助");
    assert.equal(duplicate.week.at(-1).label, "11/22");assert.equal(duplicate.week.at(-1).active, true);
    assert.throws(() => learningSummary({ getItem: key => key === "english-skills-v1" ? JSON.stringify([record, { ...record, correct: false }]) : null }, t));
  }
  const bankOnlySummary = learningSummary({ getItem: key => key === "english-wordbank-v1" ? JSON.stringify({ ...wb, days: [...wb.days, "2026-11-01"] }) : null }, t + 5 * day);
  assert.equal(bankOnlySummary.wordCardsStarted, 1);
  assert.equal(bankOnlySummary.learningDays, new Set([...wb.days, "2026-11-01"]).size);
  assert.ok(bankOnlySummary.events.some(event => event.title.includes("词卡")));
  assert.equal(bankOnlySummary.week.at(-1).active, true);
  assert.equal(summary.learningDays, 1);
  assert.equal(summary.gradedQuestions, 2);
  assert.equal(diagnosticLessons.length, 6);
  const diagnosis = recordAttempt(emptyState, {
    ...attempt,
    id: "diagnose",
    lessonId: "reported-order",
    mode: "diagnostic",
    correct: 0,
    total: 1,
  });
  assert.equal(
    recommendedLesson(diagnosis, Date.parse(attempt.at)).id,
    "sentence-roles",
  );
  assert.equal(recommendedLesson(emptyState,Date.parse(attempt.at)).id,"sentence-roles");
  assert.equal(recommendedLesson({...emptyState,progress:{"sentence-roles":{level:1,due:null}}},Date.parse(attempt.at)).id,"be-verbs");
  {
    const now=Date.parse(attempt.at),base={...emptyState,progress:Object.fromEntries(lessons.filter(lesson=>!['articles','reported-order'].includes(lesson.id)).map(lesson=>[lesson.id,{level:1,due:null}]))};
    const diagnostic=(id,offset,correct,hinted=false)=>({...attempt,id,lessonId:'reported-order',mode:'diagnostic',at:new Date(now+offset).toISOString(),correct,total:1,hinted});
    const oldWrong=diagnostic('old-wrong',-2000,0),oldPass=diagnostic('old-pass',-2000,1),newPass=diagnostic('new-pass',-1000,1),newWrong=diagnostic('new-wrong',-1000,0);
    for(const attempts of [[newPass,oldWrong],[oldWrong,newPass]])assert.equal(recommendedLesson({...base,attempts},now).id,'articles');
    for(const attempts of [[newWrong,oldPass],[oldPass,newWrong],[newPass,newWrong],[newWrong,newPass],[newPass,{...newPass,id:'same-time-help',hinted:true}],[{...newPass,id:'same-time-help',hinted:true},newPass]])assert.equal(recommendedLesson({...base,attempts},now).id,'reported-order');
    assert.equal(recommendedLesson({...base,attempts:[newPass,diagnostic('future-wrong',1000,0)]},now).id,'articles');
    assert.equal(recommendedLesson({...base,attempts:[newWrong,diagnostic('future-pass',1000,1)]},now).id,'reported-order');
    const unchanged={...base,attempts:[newPass,oldWrong,{...newWrong,id:'unknown',lessonId:'retired-lesson'}]},raw=JSON.stringify(unchanged);
    assert.equal(recommendedLesson(unchanged,now).id,'articles');assert.equal(JSON.stringify(unchanged),raw);
  }
  const dueState = {
    ...state,
    progress: {
      ...state.progress,
      "present-simple": { level: 1, due: "2026-11-20T00:00:00Z" },
    },
  };
  assert.equal(
    recommendedLesson(dueState, Date.parse(attempt.at)).id,
    "present-simple",
  );
  const reviewLesson = lessons.find((lesson) => lesson.id === "since-for");
  const firstRound = lessonQuestions(reviewLesson, "review", emptyState);
  const secondRound = lessonQuestions(reviewLesson, "review", {
    ...emptyState,
    attempts: [{ ...attempt, mode: "review" }],
  });
  assert.equal(firstRound.length, 2);
  assert.ok(
    firstRound.every(
      (question) =>
        !secondRound.some((other) => other.prompt === question.prompt),
    ),
  );
  const grammarCursor = {
    version: 1,
    session: {
      id: "resume-test",
      mode: "review",
      lesson: reviewLesson,
      questions: firstRound,
      sourceLessonIds: [reviewLesson.id, reviewLesson.id],
    },
    index: 1,
    choice: 0,
    submitted: true,
    hinted: true,
    usedHint: true,
    score: 1,
    finished: false,
  };
  assert.deepEqual(
    readGrammarCursor(JSON.stringify(grammarCursor)),
    grammarCursor,
  );
  {
    const { readGrammarCursorStrict, prepareGrammarCursorWrite } = await load("grammar-session");
    const raw = JSON.stringify(grammarCursor);
    assert.equal(readGrammarCursorStrict(null), null);
    assert.deepEqual(readGrammarCursorStrict(raw), grammarCursor);
    assert.equal(prepareGrammarCursorWrite(null, null, grammarCursor), raw);
    assert.equal(prepareGrammarCursorWrite(raw, raw, grammarCursor), raw);
    assert.throws(() => prepareGrammarCursorWrite(raw, null, grammarCursor), /另一页更新/);
    for (const invalid of ["{broken", "null", "", JSON.stringify({ ...grammarCursor, session: { ...grammarCursor.session, id: "" } })]) {
      assert.throws(() => readGrammarCursorStrict(invalid));
      assert.throws(() => prepareGrammarCursorWrite(invalid, invalid, grammarCursor));
      assert.equal(parseSnapshot({ "english-grammar-session-v1": invalid }), null);
    }
  }

  assert.equal(
    readGrammarCursor(JSON.stringify({ ...grammarCursor, index: 99 })),
    null,
  );
  assert.equal(
    readGrammarCursor(
      JSON.stringify({
        ...grammarCursor,
        session: { ...grammarCursor.session, sourceLessonIds: [] },
      }),
    ),
    null,
  );
  assert.equal(normalizeEnglishAnswer("  PRACTISE.  "), "practise");
  assert.equal(normalizeEnglishAnswer("football  。"), "football");
  assert.equal(matchesEnglishAnswer("Sunday", ["Sunday"]), true);
  assert.equal(matchesEnglishAnswer(" SUNDAY! ", ["Sunday"]), true);
  assert.equal(matchesEnglishAnswer(" new   york. ", ["New York"]), true);
  assert.equal(matchesEnglishAnswer("Monday", ["Sunday"]), false);
  assert.equal(matchesEnglishAnswer("", [" "]), false);
  assert.equal(parseSnapshot({ "english-learning-v1": "[]" }), null);
  assert.equal(parseSnapshot({ "english-vocabulary-v1": "[]" }), null);
  assert.equal(parseSnapshot({ unexpected: "{}" }), null);
  assert.deepEqual(
    parseSnapshot({ "english-learning-v1": JSON.stringify(state) }),
    { "english-learning-v1": JSON.stringify(state) },
  );
  const storage = new Map();
  let failOnKey = null;
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => {
      if (failOnKey === key) {
        failOnKey = null;
        throw new Error("quota");
      }
      storage.set(key, value);
    },
    removeItem: (key) => storage.delete(key),
  };
  localStorage.setItem(
    "english-vocabulary-v1",
    JSON.stringify({ like: { status: "checked", at: review.at } }),
  );
  const guestSnapshot = captureSnapshot();
  await switchLocalOwner("test-user", undefined, true);
  localStorage.setItem(
    "english-vocabulary-v1",
    JSON.stringify({ i: { status: "learning", at: review.at } }),
  );
  await switchLocalOwner("guest");
  assert.deepEqual(captureSnapshot(), guestSnapshot);
  await switchLocalOwner("test-user");
  assert.ok(JSON.parse(localStorage.getItem("english-vocabulary-v1")).i);
  assert.equal(localOwner(), "test-user");
  const beforeRestore = captureSnapshot();
  failOnKey = "english-passages-v1";
  await assert.rejects(() =>
    restoreSnapshot({
      "english-learning-v1": JSON.stringify(state),
      "english-passages-v1": JSON.stringify({ version: 1, progress: {} }),
    }),
  );
  assert.deepEqual(captureSnapshot(), beforeRestore);
  // Canonical history survives stale renderer mirrors; explicit restores are
  // serialized too, and their retired generation cannot resurrect old facts.
  const { commitGrammar, grammarRestoreEpochKey } = await load("grammar-store");
  const testOwner = "transaction-test";
  localStorage.setItem("english-local-owner-v1", testOwner);
  localStorage.removeItem(grammarRestoreEpochKey);
  localStorage.removeItem("english-learning-v1");
  const commit = id => commitGrammar(testOwner, latest => recordAttempt(latest, {
    id, lessonId: "noun-number", mode: "diagnostic", at: "2026-11-22T12:00:00.000Z", correct: 0, total: 1, hinted: false,
  }), () => true, new AbortController().signal);
  const one = await commit("transaction-one");
  localStorage.removeItem("english-learning-v1");
  const two = await commit("transaction-two");
  assert.equal(two.attempts.length, 2);
  await restoreSnapshot({}, testOwner);
  const freshEpoch = localStorage.getItem(grammarRestoreEpochKey);
  localStorage.setItem("english-learning-v1", JSON.stringify(one));
  localStorage.removeItem(grammarRestoreEpochKey);
  const afterRestore = await commit("transaction-after-restore");
  assert.deepEqual(afterRestore.attempts.map(a => a.id), ["transaction-after-restore"]);
  localStorage.setItem(grammarRestoreEpochKey, freshEpoch);
  const beforeConflict = captureSnapshot();
  await assert.rejects(() => restoreSnapshot({}, undefined, null), /已更新/);
  assert.deepEqual(captureSnapshot(), beforeConflict);
  const { buildMiniMockPaper, mockLevels } = await load("mini-mock");
  for (const level of mockLevels) {
    const paper = buildMiniMockPaper(level.id);
    assert.equal(paper.length, 10, `Mini-mock ${level.id} must have 10 questions`);
    for (const q of paper) {
      if (q.kind === "text") {
        assert.ok(q.checkText && q.checkText(q.modelAnswer), `Model answer failed check on ${q.id}`);
      } else {
        assert.ok(q.choices && q.choices[q.correctChoice] === q.modelAnswer, `Choice mismatch on ${q.id}`);
      }
    }
    // Verify dynamic paper rotation generates genuinely fresh questions on round 2
    const round2 = buildMiniMockPaper(level.id, 1, new Set(paper.map((q) => q.id)));
    assert.equal(round2.length, 10, `Mini-mock round 2 ${level.id} must have 10 questions`);
    const overlap = round2.filter((q) => paper.some((p) => p.id === q.id)).length;
    assert.ok(overlap <= 2, `Mini-mock round 2 ${level.id} should mostly draw fresh questions (got ${overlap} overlaps)`);
  }
  const { computeStudyRhythm, computeStudyRank } = await load("study-rhythm");
  {
    const lv1 = computeStudyRank(0);
    assert.equal(lv1.level, 1);
    assert.equal(lv1.title, "启航新手");
    assert.equal(lv1.nextFloor, 15);
    assert.equal(lv1.remainingToNext, 15);
    assert.equal(lv1.progressPercent, 0);
    const lv2 = computeStudyRank(15);
    assert.equal(lv2.level, 2);
    assert.equal(lv2.title, "词汇破冰");
    const lv8 = computeStudyRank(600);
    assert.equal(lv8.level, 8);
    assert.equal(lv8.title, "中考冲刺王");
    assert.equal(lv8.nextFloor, null);
    assert.equal(lv8.progressPercent, 100);
  }
  {
    const now = Date.parse("2026-12-11T04:00:00.000Z"); // 2026-12-11 12:00 Shanghai (Friday)
    const emptyMem = new Map();
    const memStorage = { getItem: (k) => emptyMem.get(k) ?? null };
    const fresh = computeStudyRhythm(memStorage, now);
    assert.equal(fresh.todayDate, "2026-12-11");
    assert.equal(fresh.todayActive, false);
    assert.equal(fresh.activeStageIndex, 0);
    assert.equal(fresh.noticeCourseDoneToday, false);
    assert.equal(fresh.weekDays.length, 7);
    assert.equal(fresh.weekDays[0].date, "2026-12-07"); // Monday
    assert.equal(fresh.weekDays[4].isToday, true); // Friday
    assert.equal(fresh.weekDays[6].future, true); // Sunday
    assert.equal(fresh.unlockedCount, 0);
    assert.equal(fresh.totalCards, 10);
    assert.ok(fresh.nextCard);

    // Seed 5 words learned across 3 consecutive days (Wed, Thu, Fri) + 1 future timestamp ignored
    const bankMeta = await load("word-bank-meta");
    const ids = bankMeta.wordBankIndex.slice(0, 5).map((item) => item[0]);
    const wed = Date.parse("2026-12-09T02:00:00.000Z");
    const thu = Date.parse("2026-12-10T02:00:00.000Z");
    const fri = Date.parse("2026-12-11T02:00:00.000Z");
    const entries = {
      [ids[0]]: [wed, wed + 86400000, 0, 0, []],
      [ids[1]]: [thu, thu + 86400000, 0, 0, []],
      [ids[2]]: [fri, fri + 86400000, 0, 0, []],
      [ids[3]]: [fri, fri + 86400000, 0, 0, []],
      [ids[4]]: [fri, fri + 86400000, 1, 1, [["rev-1", fri, 0, 1, 0]]],
    };
    const populated = new Map([
      [
        bankMeta.wordBankKey,
        JSON.stringify({ version: 1, entries, days: ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-15"] }),
      ],
      [
        "english-mini-mock-v1:guest",
        JSON.stringify([{ id: "m1", levelId: "grade7", score: 8, total: 10 }, { id: "m2", levelId: "grade8", score: 6, total: 10 }]),
      ],
    ]);
    const active = computeStudyRhythm({ getItem: (k) => populated.get(k) ?? null }, now);
    assert.equal(active.todayActive, true);
    assert.equal(active.currentStreak, 3);
    assert.equal(active.totalActiveDays, 3);
    assert.equal(active.weekActiveCount, 3);
    assert.equal(active.activeStageIndex, 1);
    assert.equal(active.dailyQuestsCompleted, 1);
    assert.equal(active.dailyQuests.find((q) => q.id === "quest-words").done, true);
    assert.equal(active.stageLadder.find((s) => s.id === "grade7").stars, 3);
    assert.equal(active.stageLadder.find((s) => s.id === "grade7").cleared, true);
    assert.equal(active.stageLadder.find((s) => s.id === "grade8").stars, 1);
    assert.equal(active.stageLadder.find((s) => s.id === "grade9").stars, 0);
    assert.equal(active.cards.find((c) => c.id === "word-icebreaker").unlocked, true);
    assert.equal(active.cards.find((c) => c.id === "word-independent").unlocked, true);
    assert.equal(active.unlockedCount, 2);

    // Corrupted storage must throw and never fabricate cards
    assert.throws(() =>
      computeStudyRhythm({ getItem: (k) => (k === "english-skills-v1" ? "bad-json" : null) }, now),
    );
  }
  {
    const { buildWordForgeOrders, forgeShifts } = await load("word-forge");
    for (const shift of forgeShifts) {
      const r1 = buildWordForgeOrders(shift.id, 0);
      const r2 = buildWordForgeOrders(shift.id, 1);
      assert.equal(r1.length, 5, `Word forge shift ${shift.id} must yield 5 orders`);
      assert.equal(r2.length, 5, `Word forge shift ${shift.id} round 2 must yield 5 orders`);
      for (const order of r1) {
        assert.equal(order.options.length, 4, `Order ${order.taskId} must have 4 options`);
        assert.equal(order.options.filter((o) => o.isCorrect).length, 1, `Order ${order.taskId} must have exactly 1 correct option`);
        assert.equal(new Set(order.options.map((o) => o.text.toLowerCase())).size, 4, `Order ${order.taskId} options must be unique`);
      }
      assert.notDeepEqual(r1.map((o) => o.taskId), r2.map((o) => o.taskId), `Round 2 must rotate orders`);
    }
    const { inspectorCases } = await load("notice-inspector");
    assert.equal(inspectorCases.length, 4);
    assert.ok(inspectorCases.some((c) => c.fields.some((f) => f.hasDefect === false)), "Inspector must include non-defect fields to prevent blind clicking");
    for (const c of inspectorCases) {
      assert.equal(c.fields.length, 3);
      assert.ok(fs.existsSync(`public${c.audio}`), `Inspector audio must exist: ${c.audio}`);
      for (const f of c.fields) {
        assert.ok(f.correctChoices.includes(f.correctValue), `Correct value missing from choices on ${f.id}`);
      }
    }
  }
  delete globalThis.localStorage;
  console.log("学习规则检查通过，覆盖旧数据、幂等、延迟复测、失败回退与断点。");
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
