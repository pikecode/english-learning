import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { pathToFileURL } from "node:url";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "english-indexes-"));

try {
  const mods = [
    "id",
    "answers",
    "skills",
    "listening",
    "reading",
    "skill-content",
    "passages",
    "content",
    "cloze",
    "word-form",
    "short-answer",
    "oral-response",
    "sentence-expression",
    "sentence-expression-evidence",
    "word-bank-meta",
    "word-bank",
    "progress",
    "curriculum",
    "notice-time-course",
  ];
  for (const name of mods) {
    const src = fs.readFileSync(
      path.join(root, `src/modules/learning/${name}.ts`),
      "utf8",
    );
    fs.writeFileSync(
      path.join(tmp, `${name}.mjs`),
      stripTypeScriptTypes(src)
        .replace(/(["'])\.\/([a-z-]+)\1/g, '"./$2.mjs"')
        .replace(
          /(["'])\.\/([a-z-]+)\.json\1/g,
          '"./$2.json" with { type: "json" }',
        ),
    );
  }
  for (const file of fs
    .readdirSync(path.join(root, "src/modules/learning"))
    .filter((f) => f.endsWith(".json"))) {
    fs.copyFileSync(
      path.join(root, "src/modules/learning", file),
      path.join(tmp, file),
    );
  }
  const load = (m) => import(pathToFileURL(path.join(tmp, `${m}.mjs`)).href);

  const { lessons } = await load("content");
  const { passages } = await load("passages");
  const { listeningTasks, readingTasks, writingTasks } =
    await load("skill-content");
  const { clozeTexts } = await load("cloze");
  const { wordFormTasks } = await load("word-form");
  const { shortAnswerTasks } = await load("short-answer");
  const { oralResponseTasks } = await load("oral-response");
  const { sentenceTasks } = await load("sentence-expression");

  const catalogMeta = {
    lessons: lessons.map((l) => ({
      id: l.id,
      title: l.title,
      goal: l.goal,
      prerequisites: l.prerequisites ?? [],
    })),
    passages: passages.map((p) => ({
      id: p.id,
      sentenceCount: p.sentences.length,
    })),
    listeningTaskIds: listeningTasks.map((t) => t.id),
    readingTaskIds: readingTasks.map((t) => t.id),
    writingTaskIds: writingTasks.map((t) => t.id),
    clozeTexts: clozeTexts.map((t) => ({
      id: t.id,
      blankIds: t.blanks.map((b) => b.id),
    })),
    wordFormTaskIds: wordFormTasks.map((t) => t.id),
    shortAnswerTasks: shortAnswerTasks.map((t) => ({
      id: t.id,
      questionIds: t.questions.map((q) => q.id),
    })),
    oralResponseTaskIds: oralResponseTasks.map((t) => t.id),
    sentenceTasks: sentenceTasks.map((t) => ({
      id: t.id,
      goalLabel: t.goalLabel,
    })),
  };
  const catalogPath = path.join(root, "src/modules/learning/catalog-meta.json");
  fs.writeFileSync(catalogPath, JSON.stringify(catalogMeta) + "\n");

  // Word-bank index & static shards (100 entries per chunk)
  const bankContent = JSON.parse(
    fs.readFileSync(
      path.join(root, "src/modules/learning/word-bank-content.json"),
      "utf8",
    ),
  );
  const wordBankIndex = {
    scope: bankContent.scope,
    entryCount: bankContent.entryCount,
    entries: bankContent.entries.map((e) => [e.id, e.term, e.foundation ? 1 : 0]),
  };
  fs.writeFileSync(
    path.join(root, "src/modules/learning/word-bank-index.json"),
    JSON.stringify(wordBankIndex) + "\n",
  );

  const shardDir = path.join(root, "public/data/word-bank");
  fs.mkdirSync(shardDir, { recursive: true });
  for (const existing of fs.readdirSync(shardDir)) {
    if (/^chunk-\d+\.json$/.test(existing)) fs.unlinkSync(path.join(shardDir, existing));
  }
  const chunkSize = 100;
  let chunkCount = 0;
  for (let i = 0; i < bankContent.entries.length; i += chunkSize) {
    const chunk = bankContent.entries.slice(i, i + chunkSize);
    const filename = `chunk-${String(chunkCount).padStart(2, "0")}.json`;
    fs.writeFileSync(path.join(shardDir, filename), JSON.stringify(chunk));
    chunkCount++;
  }
  const groups = [...new Set(bankContent.entries.map((e) => e.group))];
  const wordCatalog = {
    groups,
    entries: bankContent.entries.map((e) => [e.id, e.term, e.meaning, e.group]),
  };
  const wordCatalogPath = path.join(shardDir, "catalog.json");
  fs.writeFileSync(wordCatalogPath, JSON.stringify(wordCatalog));

  console.log(
    JSON.stringify({
      catalogMetaBytes: fs.statSync(catalogPath).size,
      wordBankIndexBytes: fs.statSync(
        path.join(root, "src/modules/learning/word-bank-index.json"),
      ).size,
      wordBankCatalogBytes: fs.statSync(wordCatalogPath).size,
      wordBankShards: chunkCount,
      chunkSize,
    }),
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
