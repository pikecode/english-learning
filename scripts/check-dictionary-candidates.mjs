import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
const root = new URL("../", import.meta.url);
const read = (relative) => fs.readFileSync(new URL(relative, root));
const json = (relative) => JSON.parse(read(relative).toString("utf8"));
const digest = (data) => createHash("sha256").update(data).digest("hex");
const normalize = (value) =>
  value.replaceAll("’", "'").toLowerCase().trim().replace(/\s+/g, " ");
const metadata = json("resources/reference/ecdict/source.json");
assert.match(metadata.commit, /^[a-f0-9]{40}$/);
assert.equal(metadata.upstreamDeclaredLicense, "MIT");
const license = read(metadata.files.LICENSE.path);
assert.equal(digest(license), metadata.files.LICENSE.sha256);
assert.ok(license.toString("utf8").includes("MIT License"));
for (const [name, file] of Object.entries(metadata.files))
  assert.ok(file.url.includes(`/${metadata.commit}/${name}`));
for (const [sourceFile, outputFile, scope] of [
  [
    "resources/reviewed/curriculum-vocabulary-index.json",
    "resources/drafts/curriculum-dictionary-candidates.json",
    "national-main-list-transcribed-supplements-pending",
  ],
  [
    "resources/reviewed/supplementary-lexical-index.json",
    "resources/drafts/supplementary-dictionary-candidates.json",
    "national-supplementary-index-transcribed",
  ],
  [
    "resources/drafts/2027-added-vocabulary-candidates.json",
    "resources/drafts/2027-dictionary-candidates.json",
    "target-year-scope-unverified",
  ],
]) {
  const input = json(sourceFile),
    output = json(outputFile);
  assert.equal(output.status, "authoring-candidates-not-student-content");
  assert.equal(output.scopeStatus, scope);
  assert.equal(
    output.sourceIndexSha256,
    digest(read(sourceFile)),
    "Source changed: regenerate dictionary candidates",
  );
  assert.equal(output.dictionary.commit, metadata.commit);
  assert.equal(output.dictionary.sha256, metadata.files["ecdict.csv"].sha256);
  assert.equal(output.entryCount, input.entries.length);
  assert.equal(output.entries.length, input.entries.length);
  assert.equal(
    new Set(output.entries.map((entry) => entry.sourceEntryId)).size,
    input.entries.length,
  );
  const byId = new Map(input.entries.map((entry) => [entry.id, entry]));
  for (const entry of output.entries) {
    const original = byId.get(entry.sourceEntryId);
    assert.ok(original);
    const forms = original.forms ?? [
      original.headword ?? original.headwordCandidate,
    ];
    assert.equal(entry.reviewStatus, "unreviewed-dictionary-candidate");
    for (const match of entry.matches) {
      assert.ok(forms.includes(match.form));
      assert.ok(match.records.length);
      for (const record of match.records) {
        assert.equal(normalize(record.word), normalize(match.form));
        assert.equal(typeof record.translation, "string");
        assert.equal(typeof record.phonetic, "string");
      }
    }
    assert.equal(
      entry.hasChineseTranslation,
      entry.matches.some((match) =>
        match.records.some((record) =>
          /[\u3400-\u9fff]/.test(record.translation),
        ),
      ),
    );
    assert.equal(
      entry.hasPhonetic,
      entry.matches.some((match) =>
        match.records.some((record) => record.phonetic.trim()),
      ),
    );
  }
  assert.equal(
    output.matchedEntryCount,
    output.entries.filter((entry) => entry.matches.length).length,
  );
  assert.equal(
    output.entriesWithChineseTranslation,
    output.entries.filter((entry) => entry.hasChineseTranslation).length,
  );
  assert.equal(
    output.entriesWithPhonetic,
    output.entries.filter((entry) => entry.hasPhonetic).length,
  );
  assert.deepEqual(
    output.unmatchedHeadwords,
    output.entries
      .filter((entry) => !entry.matches.length)
      .map((entry) => entry.headword),
  );
  assert.deepEqual(
    output.missingChineseTranslation,
    output.entries
      .filter((entry) => !entry.hasChineseTranslation)
      .map((entry) => entry.headword),
  );
  console.log(
    `${output.entryCount} 个词典候选通过来源、匹配和许可记录检查；中文字段 ${output.entriesWithChineseTranslation}，音标字段 ${output.entriesWithPhonetic}，仍待语境审核。`,
  );
}
