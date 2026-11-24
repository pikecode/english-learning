import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
const index = JSON.parse(
  fs.readFileSync(
    new URL(
      "../resources/reviewed/curriculum-vocabulary-index.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const source = fs.readFileSync(
  new URL(`../${index.source.file}`, import.meta.url),
);
assert.equal(
  createHash("sha256").update(source).digest("hex"),
  index.source.sha256,
  "来源PDF发生变化，需要重新核对页码。",
);
assert.equal(index.status, "main-list-source-transcribed");
assert.equal(index.entries.length, index.source.declaredWords);
assert.equal(
  index.entries.filter((entry) => entry.level2Marker).length,
  index.source.declaredLevel2Words,
);
assert.equal(index.coverage.mainListComplete, true);
assert.equal(index.coverage.supplementaryTablesComplete, false);
assert.equal(index.coverage.targetYearShanghaiScopeVerified, false);
assert.deepEqual(
  index.reviewedPages.map((page) => page.pdfPage),
  index.plannedMainListPages,
);
assert.equal(index.entryCount, index.entries.length);
assert.equal(
  new Set(index.entries.map((entry) => entry.id)).size,
  index.entryCount,
);
const reviewed = new Map(
  index.reviewedPages.map((page) => [page.pdfPage, page]),
);
assert.equal(reviewed.size, index.reviewedPages.length);
for (const entry of index.entries) {
  assert.ok(reviewed.has(entry.source.pdfPage));
  assert.equal(entry.source.printedPage, entry.source.pdfPage - 7);
  assert.ok([1, 2].includes(entry.source.column));
  assert.ok(Number.isInteger(entry.source.row) && entry.source.row > 0);
  assert.ok(entry.display.trim());
  assert.ok(entry.forms.includes(entry.headword));
  assert.ok(
    entry.forms.length &&
      entry.forms.every((form) => typeof form === "string" && form.trim()),
  );
  assert.equal(
    new Set(entry.forms.map((form) => form.toLowerCase())).size,
    entry.forms.length,
  );
  assert.equal(typeof entry.level2Marker, "boolean");
  assert.equal(entry.review.sourceStatus, "image-compared-by-assistant");
  assert.equal(entry.review.teachingStatus, "pending");
}
for (const [number, page] of reviewed) {
  assert.equal(page.printedPage, number - 7);
  assert.ok(index.plannedMainListPages.includes(number));
  assert.equal(
    index.entries.filter((entry) => entry.source.pdfPage === number).length,
    page.entryCount,
  );
  for (const column of [1, 2]) {
    const rows = index.entries
      .filter(
        (entry) =>
          entry.source.pdfPage === number && entry.source.column === column,
      )
      .map((entry) => entry.source.row)
      .sort((a, b) => a - b);
    assert.deepEqual(
      rows,
      rows.map((_, position) => position + 1),
    );
  }
}
for (const name of ["basketball", "be", "borrow", "child", "China", "centre"])
  assert.ok(index.entries.some((entry) => entry.headword === name));
const find = (headword) =>
  index.entries.find((entry) => entry.headword === headword);
assert.ok(find("be").forms.includes("are"));
assert.ok(find("child").forms.includes("children"));
assert.ok(find("centre").forms.includes("center"));
assert.equal(find("be").level2Marker, true);
assert.equal(find("borrow").level2Marker, false);
console.log(
  `词汇来源结构通过：${reviewed.size} 页、${index.entryCount} 个主表来源条目，包含页码、变体和星号；教学审核待完成。`,
);
assert.equal(
  index.source.declaredWords,
  index.source.declaredLevel2Words + index.source.declaredAdditionalStageWords,
);
const candidates = JSON.parse(
  fs.readFileSync(
    new URL(
      "../resources/drafts/2027-added-vocabulary-candidates.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
assert.equal(candidates.status, "unverified-target-year-scope");
assert.equal(candidates.source.originalPublisherVerified, false);
assert.equal(candidates.entryCount, 130);
assert.equal(candidates.entries.length, 130);
assert.equal(
  new Set(candidates.entries.map((entry) => entry.headwordCandidate)).size,
  130,
);
assert.equal(
  createHash("sha256")
    .update(
      fs.readFileSync(
        new URL(`../${candidates.source.image}`, import.meta.url),
      ),
    )
    .digest("hex"),
  candidates.source.sha256,
);
assert.ok(
  candidates.entries.some((entry) => entry.headwordCandidate === "due to"),
);
const spelling = candidates.entries.find(
  (entry) => entry.headwordCandidate === "apologize",
);
assert.equal(spelling.notationReview.status, "source-label-conflict");
const structure = JSON.parse(
  fs.readFileSync(
    new URL(
      "../resources/drafts/2027-structure-photo-transcription.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
assert.equal(structure.status, "third-party-photo-unverified");
assert.equal(structure.source.originalPublisherVerified, false);
for (const part of [structure.written, structure.oral]) {
  assert.equal(
    part.parts.reduce((sum, item) => sum + item.questionCount, 0),
    part.questionCount,
  );
  assert.equal(
    part.parts.reduce((sum, item) => sum + item.points, 0),
    part.points,
  );
}
assert.ok(
  structure.written.parts.some((part) => part.types?.includes("阅读简答")),
);
assert.ok(
  !structure.written.parts.some((part) => part.types?.includes("读后续写")),
);
const raw = JSON.parse(
  fs.readFileSync(
    new URL(
      "../resources/drafts/curriculum-vocabulary-column-ocr.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
assert.equal(raw.status, "unreviewed-column-ocr");
assert.equal(raw.sourceSha256, index.source.sha256);
assert.equal(raw.pageCount, 31);
assert.equal(raw.pages.length, 31);
assert.equal(
  raw.lineCount,
  raw.pages.reduce((sum, page) => sum + page.lines.length, 0),
);
for (const page of raw.pages) {
  assert.equal(page.lineCount, page.lines.length);
  assert.ok(
    page.lines.every(
      (line) =>
        typeof line.text === "string" &&
        [0, 1].includes(line.column) &&
        line.confidence >= 0 &&
        line.confidence <= 1,
    ),
  );
}
console.log(
  "转载候选与OCR草稿结构通过，保持未核实标记，阅读简答与拼写冲突均保留。",
);
