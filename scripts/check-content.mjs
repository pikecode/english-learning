import { contentInventory, checkDocumentationSummary } from "./lib/content-inventory.mjs";
import { checkGrammarSourceMap } from "./lib/grammar-source-map.mjs";
import fs from "node:fs";
import { audioFingerprint, audioDigest } from "./lib/audio-manifest.mjs";
import path from "node:path";
import { stripTypeScriptTypes } from "node:module";
import os from "node:os";
import { pathToFileURL, fileURLToPath } from "node:url";
let inventory;
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "english-content-"));
try {
  for (const name of [
    "catalog-meta",
    "passage-state",
    "sentence-expression",
    "sentence-expression-evidence",
    "passages",
    "sentence-support",
    "content",
    "skill-content",
    "reading",
    "skills",
    "listening",
    "cloze",
    "answers",
    "question-support",
  ]) {
    const source = fs.readFileSync(
      new URL(`../src/modules/learning/${name}.ts`, import.meta.url),
      "utf8",
    );
    fs.writeFileSync(
      path.join(temporary, `${name}.mjs`),
      stripTypeScriptTypes(source).replace(/(["'])\.\/([a-z-]+)\1/g, '"./$2.mjs"').replace(
        /(["'])\.\/([a-z-]+)\.json\1/g,
        '"./$2.json" with { type: "json" }',
      ),
    );
  }
  fs.copyFileSync(new URL("../src/modules/learning/catalog-meta.json", import.meta.url), path.join(temporary, "catalog-meta.json"));
  fs.copyFileSync(new URL("../src/modules/learning/grammar-lessons.json", import.meta.url), path.join(temporary, "grammar-lessons.json"));
  fs.copyFileSync(
    new URL("../src/modules/learning/additional-review.json", import.meta.url),
    path.join(temporary, "additional-review.json"),
  );
  fs.copyFileSync(
    new URL("../src/modules/learning/grammar-glossary.json", import.meta.url),
    path.join(temporary, "grammar-glossary.json"),
  );
  const { questionWords, validQuestionMeanings } = await import(
    pathToFileURL(path.join(temporary, "question-support.mjs")).href
  );
  fs.copyFileSync(
    new URL("../src/modules/learning/passage-expansion.json", import.meta.url),
    path.join(temporary, "passage-expansion.json"),
  );
  fs.copyFileSync(new URL("../src/modules/learning/reading-text-content.json", import.meta.url), path.join(temporary, "reading-text-content.json"));
  fs.copyFileSync(new URL("../src/modules/learning/listening-notices.json", import.meta.url), path.join(temporary, "listening-notices.json"));
  fs.copyFileSync(new URL("../src/modules/learning/cloze-content.json", import.meta.url), path.join(temporary, "cloze-content.json"));
  const { clozeTasks } = await import(pathToFileURL(path.join(temporary, "cloze.mjs")).href);
  const { listeningTasks, readingTasks, writingTasks } = await import(
    pathToFileURL(path.join(temporary, "skill-content.mjs")).href
  );
  const { lessons } = await import(
    pathToFileURL(path.join(temporary, "content.mjs")).href
  );
  const { passages, passageChecks } = await import(
    pathToFileURL(path.join(temporary, "passages.mjs")).href
  );
  const { sentenceChunks, vocabularyForSentence } = await import(
    pathToFileURL(path.join(temporary, "sentence-support.mjs")).href
  );
  const sourceCalendar = JSON.parse(
    fs.readFileSync(
      new URL(
        "../resources/reviewed/curriculum-vocabulary-supplements.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ).calendar;
  const calendarIds = new Set(sourceCalendar.map((entry) => entry.id));
  fs.copyFileSync(new URL("../src/modules/learning/sentence-expression-content.json",import.meta.url),path.join(temporary,"sentence-expression-content.json"));
  const { sentenceTasks, sentenceTaskVersion } = await import(pathToFileURL(path.join(temporary,"sentence-expression.mjs")).href);
  const { validSentenceVersion } = await import(pathToFileURL(path.join(temporary,"sentence-expression-evidence.mjs")).href);
  const errors = [];
  if (sentenceTasks.length !== 40 || new Set(sentenceTasks.map(task => task.id)).size !== sentenceTasks.length || new Set(sentenceTasks.map(task => task.goalId)).size !== 20) errors.push("整句改写题目或目标数量需核对");
  for (const task of sentenceTasks) {
    if (!validSentenceVersion(sentenceTaskVersion(task)) || !lessons.some(lesson => lesson.id === task.sourceLessonId)) errors.push(`整句改写来源或结构无效 ${task.id}`);
    if (task.stage === "context-check" && !sentenceTasks.some(other => other.id === task.relatedTaskId && other.goalId === task.goalId)) errors.push(`整句改写换语境关联无效 ${task.id}`);
  }
  console.log("整句改写内容检查：40题20目标、句型快照、来源微课和换语境关联；仍待独立教学审核。");
  for (const lesson of lessons) {
    if (lesson.sourceEntryIds?.some((id) => !calendarIds.has(id)))
      errors.push(`来源条目不存在 ${lesson.id}`);
    for (const question of [...lesson.practice, ...lesson.review]) {
      if (!question.translation?.trim())
        errors.push(`缺少整句理解 ${lesson.id}: ${question.prompt}`);
      if (!validQuestionMeanings(question.prompt, question.wordMeanings)) errors.push(`题干语境词义无效 ${lesson.id}`);
      for (const word of questionWords(question.prompt, question.wordMeanings)) {
        if (!word.meaning)
          errors.push(`缺少题干词义 ${lesson.id}: ${word.word}`);
      }
    }
  }

  const expansion = JSON.parse(
    fs.readFileSync(
      new URL(
        "../src/modules/learning/passage-expansion.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const manifest = JSON.parse(
    fs.readFileSync(
      new URL(
        "../resources/generated/passage-audio-manifest.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  for (const course of expansion.passages) {
    const items = [
      ...course.sentences.map((sentence, index) => ({
        text: sentence.en,
        file: `sentence-${index}.m4a`,
      })),
      ...course.words.map((word, index) => ({
        text: word.word,
        file: `word-${index}.m4a`,
      })),
    ];
    for (const item of items) {
      const key = `${course.id}/${item.file}`;
      const file = new URL(`../public/audio/${key}`, import.meta.url);
      if (
        manifest.files[key]?.fingerprint !==
        audioFingerprint(item.text, expansion.audio)
      )
        errors.push(`音频文本或声音版本过期 ${key}`);
      if (
        !fs.existsSync(file) ||
        manifest.files[key]?.digest !== audioDigest(fs.readFileSync(file))
      )
        errors.push(`音频文件与生成记录不一致 ${key}`);
    }
  }
  const expanded = JSON.parse(fs.readFileSync(new URL("../src/modules/learning/passage-expansion.json", import.meta.url), "utf8"));
  for (const [sentence, meanings] of Object.entries(expanded.sentenceVocabulary)) {
    if (!passages.some(passage => passage.sentences.some(item => item.en === sentence))) errors.push(`语境词义缺少课程句子 ${sentence}`);
    const tokens = sentence.toLowerCase().match(/[a-z]+/g) ?? [];
    for (const [word, meaning] of Object.entries(meanings)) if (!tokens.includes(word) || !meaning.trim()) errors.push(`语境词义无效 ${sentence}/${word}`);
  }
  const ids = new Set();
  for (const passage of passages) {
    if (ids.has(passage.id)) errors.push(`重复课程 ${passage.id}`);
    ids.add(passage.id);
    for (const [index, sentence] of passage.sentences.entries()) {
      if (!sentence.zh || !sentence.en)
        errors.push(`句子缺少内容 ${passage.id}/${index}`);
      if (!sentenceChunks[sentence.en]?.length)
        errors.push(`缺少短语分块 ${sentence.en}`);
      const writtenWords = (value) =>
        (value.toLowerCase().match(/[a-z]+/g) ?? []).join(" ");
      if (
        sentenceChunks[sentence.en]?.length &&
        writtenWords(
          sentenceChunks[sentence.en].map((chunk) => chunk.en).join(" "),
        ) !== writtenWords(sentence.en)
      )
        errors.push(`短语分块未完整还原句子 ${sentence.en}`);

      if (
        vocabularyForSentence(sentence.en).some(
          (word) => word.meaning === "词义待补充",
        )
      )
        errors.push(`缺少词义 ${sentence.en}`);
      if (
        !fs.existsSync(
          new URL(
            `../public/audio/${passage.id}/sentence-${index}.m4a`,
            import.meta.url,
          ),
        )
      )
        errors.push(`缺少句子音频 ${passage.id}/${index}`);
    }
    for (const [index, word] of passage.words.entries()) {
      if (
        !passage.sentences.some((sentence) =>
          sentence.en.toLowerCase().includes(word.word.toLowerCase()),
        )
      )
        errors.push(`目标词未进入句子 ${passage.id}/${word.word}`);
      if (
        !fs.existsSync(
          new URL(
            `../public/audio/${passage.id}/word-${index}.m4a`,
            import.meta.url,
          ),
        )
      )
        errors.push(`缺少单词音频 ${passage.id}/${index}`);
    }
    const check = passageChecks[passage.id];
    if (
      !check?.choices[check.answer] ||
      new Set(check.choices).size !== check.choices.length
    )
      errors.push(`检查题无效 ${passage.id}`);
    for (const answer of passage.transfer.answers)
      if (!answer.trim()) errors.push(`换词答案无效 ${passage.id}`);
  }
  const lessonIds = new Set(lessons.map((lesson) => lesson.id));
  if (lessonIds.size !== lessons.length) errors.push("专项课程 ID 重复");
  for (const lesson of lessons) {
    const allQuestions = [...lesson.practice, ...lesson.review];
    if (lesson.practice.length < 2 || lesson.review.length < 2)
      errors.push(`题量不足 ${lesson.id}`);
    if (
      new Set(allQuestions.map((question) => question.prompt)).size !==
      allQuestions.length
    )
      errors.push(`学习与复测题干重复 ${lesson.id}`);
    for (const question of allQuestions) {
      if (
        !question.choices[question.answer] ||
        !question.explanation ||
        !question.hint ||
        new Set(question.choices).size !== question.choices.length
      )
        errors.push(`专项题目无效 ${lesson.id}`);
    }
    for (const id of lesson.prerequisites ?? [])
      if (!lessonIds.has(id)) errors.push(`缺少前置知识 ${lesson.id}/${id}`);
    function visit(id, path) {
      if (path.includes(id)) {
        errors.push(`前置关系成环 ${[...path, id].join(" -> ")}`);
        return;
      }
      for (const prerequisite of lessons.find((item) => item.id === id)
        ?.prerequisites ?? [])
        visit(prerequisite, [...path, id]);
    }
    visit(lesson.id, []);
  }
  const taskIds = [...listeningTasks, ...readingTasks, ...writingTasks, ...clozeTasks].map(
    (task) => task.id,
  );
  if (new Set(taskIds).size !== taskIds.length)
    errors.push("综合训练任务 ID 重复");
  for (const task of listeningTasks) {
    if (
      !task.answers.length ||
      !task.answers.every((answer) => answer.trim()) ||
      !fs.existsSync(new URL(`../public${task.audio}`, import.meta.url))
    )
      errors.push(`听记任务资源无效 ${task.id}`);
  }
  for (const task of readingTasks)
    if (!task.choices[task.answer] || !task.explanation)
      errors.push(`阅读任务答案无效 ${task.id}`);
  for (const task of writingTasks)
    if (
      task.checklist.length !== 3 ||
      !task.prompt ||
      !task.support ||
      !task.supportLines?.length ||
      task.supportLines.some((line) => !line.en || !line.zh)
    )
      errors.push(`写作任务无效 ${task.id}`);
  if (errors.length) throw new Error(errors.join("\n"));
  const catalogMeta = JSON.parse(
    fs.readFileSync(new URL("../src/modules/learning/catalog-meta.json", import.meta.url), "utf8"),
  );
  const expectedLessons = lessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    goal: lesson.goal,
    prerequisites: lesson.prerequisites ?? [],
  }));
  if (JSON.stringify(catalogMeta.lessons) !== JSON.stringify(expectedLessons)) {
    throw new Error("catalog-meta.json 专项微课元数据与源数据不一致，请运行 npm run generate:indexes");
  }
  const expectedPassages = passages.map((passage) => ({
    id: passage.id,
    sentenceCount: passage.sentences.length,
  }));
  if (JSON.stringify(catalogMeta.passages) !== JSON.stringify(expectedPassages)) {
    throw new Error("catalog-meta.json 短文元数据与源数据不一致，请运行 npm run generate:indexes");
  }
  if (
    JSON.stringify(catalogMeta.listeningTaskIds) !== JSON.stringify(listeningTasks.map((t) => t.id)) ||
    JSON.stringify(catalogMeta.readingTaskIds) !== JSON.stringify(readingTasks.map((t) => t.id)) ||
    JSON.stringify(catalogMeta.writingTaskIds) !== JSON.stringify(writingTasks.map((t) => t.id)) ||
    JSON.stringify(catalogMeta.clozeTexts.flatMap((t) => t.blankIds)) !== JSON.stringify(clozeTasks.map((t) => t.id)) ||
    JSON.stringify(catalogMeta.sentenceTasks) !== JSON.stringify(sentenceTasks.map((t) => ({ id: t.id, goalLabel: t.goalLabel })))
  ) {
    throw new Error("catalog-meta.json 技能/整句任务元数据与源数据不一致，请运行 npm run generate:indexes");
  }
  checkGrammarSourceMap(lessons, fileURLToPath(new URL("../", import.meta.url)));
  inventory = contentInventory({passages,lessons,listeningTasks,readingTasks,writingTasks});
  console.log(
    `内容结构检查通过，${passages.length} 篇短文、${lessons.length} 个专项微课、${taskIds.length} 个听读写任务，另有${inventory.short}篇阅读简答任务。教学准确性需人工审核。`,
  );
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}

await import("./check-word-bank.mjs");

await import("./check-short-answer.mjs");
await import("./check-reading.mjs");
await import("./check-listening.mjs");
await import("./check-cloze.mjs");
await import("./check-word-form.mjs");
await import("./check-oral-response.mjs");

if (fs.existsSync(new URL("../resources/generated/voicebox-audio-manifest.json", import.meta.url))) {
  const { checkVoiceboxAudio } = await import("./lib/voicebox-audio-audit.mjs");
  await checkVoiceboxAudio(fileURLToPath(new URL("../", import.meta.url)));
}
checkDocumentationSummary(inventory, process.argv.includes("--update-docs"));
