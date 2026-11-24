import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
const read = (file) =>
  JSON.parse(
    fs.readFileSync(
      new URL(`../resources/reviewed/${file}`, import.meta.url),
      "utf8",
    ),
  );
const main = read("curriculum-vocabulary-index.json"),
  supplement = read("curriculum-vocabulary-supplements.json");
assert.equal(supplement.source.sha256, main.source.sha256);
assert.equal(supplement.status, "source-transcribed-teaching-review-pending");
assert.deepEqual(supplement.reviewedPages, [135, 136, 137, 138, 139]);
const groups = [
  supplement.numerals,
  supplement.calendar,
  supplement.geography,
  supplement.organizations,
  supplement.culturalNames,
];
const entries = groups.flat();
assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length);
for (const entry of entries) {
  assert.ok(supplement.reviewedPages.includes(entry.source.pdfPage));
  assert.equal(entry.source.printedPage, entry.source.pdfPage - 7);
  assert.ok(entry.source.row > 0);
}
assert.equal(supplement.numerals.length, 30);
assert.equal(supplement.numerals.filter((entry) => entry.ordinal).length, 28);
for (const word of ["thousand", "million"])
  assert.equal(
    supplement.numerals.find((entry) => entry.cardinal === word).ordinal,
    null,
  );
assert.equal(
  supplement.numerals.find((entry) => entry.cardinal === "forty").ordinal,
  "fortieth",
);
assert.equal(
  supplement.numerals.find((entry) => entry.cardinal === "twelve").ordinal,
  "twelfth",
);
for (const [kind, count] of [
  ["month", 12],
  ["weekday", 7],
]) {
  const rows = supplement.calendar.filter((entry) => entry.kind === kind);
  assert.equal(rows.length, count);
  assert.deepEqual(
    rows.map((entry) => entry.position),
    Array.from({ length: count }, (_, i) => i + 1),
  );
  assert.ok(rows.every((entry) => /^[A-Z]/.test(entry.word)));
}
assert.equal(supplement.geography.length, 27);
assert.equal(
  supplement.geography.find((entry) => entry.display === "Antarctica").related,
  null,
);
assert.ok(supplement.geography.some((entry) => entry.forms.includes("UK")));
assert.equal(supplement.organizations.length, 7);
assert.equal(supplement.culturalNames.length, 32);
assert.ok(
  supplement.culturalNames.some((entry) =>
    entry.forms.includes("The Yangtze River"),
  ),
);
const lexical = read("supplementary-lexical-index.json");
assert.equal(
  lexical.status,
  "supplementary-source-transcribed-teaching-review-pending",
);
const sourceBytes = fs.readFileSync(
  new URL(
    "../resources/reviewed/curriculum-vocabulary-supplements.json",
    import.meta.url,
  ),
);
assert.equal(
  lexical.sourceTableSha256,
  createHash("sha256").update(sourceBytes).digest("hex"),
);
assert.equal(lexical.entryCount, 161);
assert.equal(lexical.entries.length, 161);
assert.equal(new Set(lexical.entries.map((entry) => entry.id)).size, 161);
const sourceRows = new Map(entries.map((entry) => [entry.id, entry]));
for (const entry of lexical.entries) {
  const original = sourceRows.get(entry.sourceEntryId);
  assert.ok(original);
  assert.deepEqual(entry.source, original.source);
  assert.ok(entry.forms.includes(entry.headword));
  assert.ok(
    entry.forms.length &&
      entry.forms.every((form) => typeof form === "string" && form.trim()),
  );
}
const reference = read("irregular-verb-source-reference.json");
assert.equal(reference.source.sha256, main.source.sha256);
assert.equal(reference.structuredFormsAvailable, false);
assert.equal(
  reference.observedEntryCount,
  reference.pages.reduce((sum, page) => sum + page.observedEntryCount, 0),
);
console.log(
  `附表来源检查通过：${entries.length} 个分组条目，月/星期19词；动词表保留原件页码参考。`,
);
