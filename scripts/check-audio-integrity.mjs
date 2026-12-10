import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const root = fileURLToPath(new URL("../", import.meta.url));
const temporary = fs.mkdtempSync(
  path.join(os.tmpdir(), "english-audio-integrity-"),
);
try {
  for (const relative of [
    "src/modules/learning",
    "public/audio",
    "public/data",
    "resources/generated",
    "scripts/lib",
    "resources/reviewed",
    "resources/reference/english-curriculum-standard-2022.pdf",
    "README.md",
    "docs",
  ])
    fs.cpSync(path.join(root, relative), path.join(temporary, relative), {
      recursive: true,
    });
  fs.copyFileSync(path.join(root, "scripts/check-word-bank.mjs"), path.join(temporary, "scripts/check-word-bank.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-short-answer.mjs"), path.join(temporary, "scripts/check-short-answer.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-reading.mjs"), path.join(temporary, "scripts/check-reading.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-listening.mjs"), path.join(temporary, "scripts/check-listening.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-cloze.mjs"), path.join(temporary, "scripts/check-cloze.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-word-form.mjs"), path.join(temporary, "scripts/check-word-form.mjs"));
  fs.copyFileSync(path.join(root, "scripts/check-oral-response.mjs"), path.join(temporary, "scripts/check-oral-response.mjs"));
  const checker = path.join(temporary, "scripts/check-content.mjs");
  fs.copyFileSync(path.join(root, "scripts/check-content.mjs"), checker);
  const check = () =>
    spawnSync(process.execPath, ["--no-warnings", checker], {
      encoding: "utf8",
    });
  let result = check();
  assert.equal(result.status, 0, result.stderr);
  const mapFile = path.join(temporary, "resources/reviewed/grammar-source-map.json");
  const mapOriginal = fs.readFileSync(mapFile, "utf8");
  for (const [mutate, message] of [
    [map => map.lessons.shift(), "缺少课程来源映射"],
    [map => map.lessons[0].sourceNodeIds.push("unknown-node"), "未知来源节点"],
    [map => map.source.sha256 = "0".repeat(64), "来源原件摘要"],
    [map => map.lessons[0].teachingReview = "approved", "教学/年度状态"],
    [map => map.nodes.find(node => node.id === "nonfinite-ing").requirement = "standard", "理解要求标记"],
  ]) {
    const invalid = JSON.parse(mapOriginal); mutate(invalid);
    fs.writeFileSync(mapFile, JSON.stringify(invalid));
    result = check(); assert.notEqual(result.status, 0); assert.ok(result.stderr.includes(message), result.stderr);
  }
  fs.writeFileSync(mapFile, mapOriginal);
  const lessonsFile = path.join(temporary, "src/modules/learning/grammar-lessons.json");
  const lessonsOriginal = fs.readFileSync(lessonsFile, "utf8");
  for (const meanings of [{ may: "" }, { May: "五月" }, { missing: "五月" }, { may: 5 }]) {
    const invalid = JSON.parse(lessonsOriginal);
    invalid.find(lesson => lesson.id === "date-expressions").practice[1].wordMeanings = meanings;
    fs.writeFileSync(lessonsFile, JSON.stringify(invalid)); result = check();
    assert.notEqual(result.status, 0); assert.ok(result.stderr.includes("题干语境词义无效"), result.stderr);
  }
  fs.writeFileSync(lessonsFile, lessonsOriginal);
  const bankFile = path.join(temporary, "src/modules/learning/word-bank-content.json");
  const bankOriginal = fs.readFileSync(bankFile, "utf8");
  for (const term of ["a.m.", "p.m.", "mother"]) {
    const invalid = JSON.parse(bankOriginal);
    const entry = invalid.entries.find(item => item.term === term);
    assert.ok(entry, `Missing boundary fixture: ${term}`);
    for (const sentence of entry.sentences) sentence.en = sentence.en.replaceAll(term, `x${term}y`);
    fs.writeFileSync(bankFile, JSON.stringify(invalid));
    result = check();
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(`target word absent ${term}`), result.stderr);
  }
  fs.writeFileSync(bankFile, bankOriginal);
  const incompleteBank = JSON.parse(bankOriginal);
  const removedMain = incompleteBank.entries.find(entry => entry.term === "worth");
  assert.ok(removedMain && !removedMain.foundation);
  incompleteBank.entries = incompleteBank.entries.filter(entry => entry.id !== removedMain.id);
  incompleteBank.entryCount = incompleteBank.entries.length;
  fs.writeFileSync(bankFile, JSON.stringify(incompleteBank));
  result = check();
  assert.notEqual(result.status, 0);
  assert.ok(result.stderr.includes(`missing main source ${removedMain.sourceEntryId}`), result.stderr);
  fs.writeFileSync(bankFile, bankOriginal);
  const resourceFile = path.join(
    temporary,
    "src/modules/learning/passage-expansion.json",
  );
  const original = fs.readFileSync(resourceFile, "utf8");
  const rewritten = JSON.parse(original);
  rewritten.passages[0].sentences[0].en = "I help my mother cook.";
  fs.writeFileSync(resourceFile, JSON.stringify(rewritten));
  result = check();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /音频文本或声音版本过期/);
  const changed = JSON.parse(original);
  if (changed.audio.generator === "voicebox") changed.audio.speed += 0.1; else changed.audio.rate++;
  fs.writeFileSync(resourceFile, JSON.stringify(changed));
  result = check();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /音频文本或声音版本过期/);
  fs.writeFileSync(resourceFile, original);
  const readmeFile=path.join(temporary,"README.md");
  const readme=fs.readFileSync(readmeFile,"utf8");
  fs.writeFileSync(readmeFile,readme.replace("<!-- content-summary:start -->","<!-- content-summary:start -->\noutdated"));
  result=check();assert.notEqual(result.status,0);assert.match(result.stderr,/文档课程统计与实际内容不一致/);
  fs.writeFileSync(readmeFile,readme);
  const readingFile = path.join(temporary, "src/modules/learning/reading-text-content.json");
  const readingOriginal = fs.readFileSync(readingFile, "utf8");
  const invalidEvidence = JSON.parse(readingOriginal);
  invalidEvidence.texts[0].questions[0].evidence = [invalidEvidence.texts[0].sentences.length];
  fs.writeFileSync(readingFile, JSON.stringify(invalidEvidence));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Invalid reading evidence/);
  const invalidChunk = JSON.parse(readingOriginal);
  invalidChunk.texts[0].sentences[0].chunks[0].en = "Changed phrase";
  fs.writeFileSync(readingFile, JSON.stringify(invalidChunk));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Incomplete reading chunks/);
  fs.writeFileSync(readingFile, readingOriginal);
  const invalidMapEdge = JSON.parse(readingOriginal);
  invalidMapEdge.texts.find(text => text.genre === "map").routeMap.diagram.edges[0].to = "missing-node";
  fs.writeFileSync(readingFile, JSON.stringify(invalidMapEdge));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Invalid reading map edge/);
  const invalidMapAnswer = JSON.parse(readingOriginal);
  invalidMapAnswer.texts.find(text => text.genre === "map").questions[0].answer = 1;
  fs.writeFileSync(readingFile, JSON.stringify(invalidMapAnswer));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Reading map answer invalid/);
  const invalidMapTime = JSON.parse(readingOriginal);
  const mapQuestion = invalidMapTime.texts.find(text => text.genre === "map").questions[0];
  mapQuestion.question = mapQuestion.question.replace("9:50", "9:40");
  fs.writeFileSync(readingFile, JSON.stringify(invalidMapTime));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Reading map question time mismatch/);
  fs.writeFileSync(readingFile, readingOriginal);

  const listeningFile = path.join(temporary, "src/modules/learning/listening-notices.json");
  const listeningOriginal = fs.readFileSync(listeningFile, "utf8");
  const outdatedNotice = JSON.parse(listeningOriginal);
  outdatedNotice.texts[0].sentence += " Please listen carefully.";
  fs.writeFileSync(listeningFile, JSON.stringify(outdatedNotice));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Listening audio text expired/);
  fs.writeFileSync(listeningFile, listeningOriginal);
  const listeningAudio = path.join(temporary, "public/audio/listening-notices/library-visit.m4a");
  const listeningBytes = fs.readFileSync(listeningAudio);
  fs.appendFileSync(listeningAudio, "changed");
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Listening audio digest invalid/);
  fs.writeFileSync(listeningAudio, listeningBytes);
  const clozeFile = path.join(temporary, "src/modules/learning/cloze-content.json");
  const clozeOriginal = fs.readFileSync(clozeFile, "utf8");
  const badCloze = JSON.parse(clozeOriginal); badCloze.texts[0].blanks[0].evidenceSentence = 99;
  fs.writeFileSync(clozeFile, JSON.stringify(badCloze));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Invalid cloze evidence/);
  const missingCloze = JSON.parse(clozeOriginal); missingCloze.texts[0].sentences[0].en = "The reading corner is quiet.";
  fs.writeFileSync(clozeFile, JSON.stringify(missingCloze));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Cloze marker count mismatch/);
  fs.writeFileSync(clozeFile, clozeOriginal);
  const shortFile = path.join(temporary, "src/modules/learning/short-answer-content.json");
  const shortOriginal = fs.readFileSync(shortFile, "utf8");
  const badShortEvidence = JSON.parse(shortOriginal);
  const multiQuestion = badShortEvidence.tasks.flatMap(task => task.questions).find(question => question.evidenceSentences?.length > 1);
  multiQuestion.evidenceSentences.push(99);
  fs.writeFileSync(shortFile, JSON.stringify(badShortEvidence));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Invalid short answer evidence/);
  fs.writeFileSync(shortFile, shortOriginal);
  const wordFormFile = path.join(temporary, "src/modules/learning/word-form-content.json");
  const wordFormOriginal = fs.readFileSync(wordFormFile, "utf8");
  const invalidRelation = JSON.parse(wordFormOriginal);
  invalidRelation.tasks.find(task => task.stage === "context-check").relatedTaskId = "missing-task";
  fs.writeFileSync(wordFormFile, JSON.stringify(invalidRelation));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Invalid word form relation/);
  const repeatedContext = JSON.parse(wordFormOriginal);
  const contextTask = repeatedContext.tasks.find(task => task.stage === "context-check");
  contextTask.template = repeatedContext.tasks.find(task => task.id === contextTask.relatedTaskId).template;
  fs.writeFileSync(wordFormFile, JSON.stringify(repeatedContext));
  result = check(); assert.notEqual(result.status, 0); assert.match(result.stderr, /Repeated word form context/);
  fs.writeFileSync(wordFormFile, wordFormOriginal);
  const audioFile = path.join(
    temporary,
    "public/audio/family-meal/sentence-0.m4a",
  );
  fs.appendFileSync(audioFile, "changed");
  result = check();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /音频文件与生成记录不一致/);
  console.log(
    "音频资源完整性通过：正常资源接受、主表缺项拒绝、点号缩写/普通词嵌入假匹配拒绝、文本与声音配置变化拒绝、文件变更拒绝，阅读依据与分块异常拒绝，路线图节点/答案/题干时间冲突拒绝，通知文本和音频变更拒绝，语篇词汇依据与标记异常拒绝，词形关联缺失与重复语境拒绝，简答多句依据越界拒绝；原始资源未修改。",
  );
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
