import fs from "node:fs";
import { audioFingerprint, audioDigest } from "./lib/audio-manifest.mjs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const root = fileURLToPath(new URL("../", import.meta.url));
const resource = JSON.parse(
  fs.readFileSync(
    path.join(root, "src/modules/learning/passage-expansion.json"),
    "utf8",
  ),
);
if (resource.audio.generator === "voicebox") {
  const result=spawnSync(process.execPath,[path.join(root,"scripts/voicebox-audio-command.mjs")],{cwd:root,stdio:"inherit"});
  if(result.error)throw result.error;
  process.exit(result.status??1);
}
if (process.platform !== "darwin")
  throw new Error("本地音频生成需要 macOS 的 say 和 afconvert。");
const manifestFile = path.join(
  root,
  "resources/generated/passage-audio-manifest.json",
);
const manifest = fs.existsSync(manifestFile)
  ? JSON.parse(fs.readFileSync(manifestFile, "utf8"))
  : { version: 1, files: {} };
const temporary = fs.mkdtempSync(
  path.join(os.tmpdir(), "english-passage-audio-"),
);
let generated = 0,
  existing = 0;
try {
  for (const passage of resource.passages) {
    const directory = path.join(root, "public/audio", passage.id);
    fs.mkdirSync(directory, { recursive: true });
    const items = [
      ...passage.sentences.map((sentence, index) => ({
        text: sentence.en,
        file: `sentence-${index}.m4a`,
      })),
      ...passage.words.map((word, index) => ({
        text: word.word,
        file: `word-${index}.m4a`,
      })),
    ];
    for (const item of items) {
      const output = path.join(directory, item.file);
      const key = `${passage.id}/${item.file}`;
      const fingerprint = audioFingerprint(item.text, resource.audio);
      if (
        fs.existsSync(output) &&
        manifest.files[key]?.fingerprint === fingerprint &&
        manifest.files[key]?.digest === audioDigest(fs.readFileSync(output)) &&
        !process.argv.includes("--force")
      ) {
        existing++;
        continue;
      }
      const source = path.join(temporary, "source.aiff"),
        encoded = path.join(temporary, "encoded.m4a");
      fs.rmSync(source, { force: true });
      fs.rmSync(encoded, { force: true });
      for (const [command, args] of [
        [
          "say",
          [
            "-v",
            resource.audio.voice,
            "-r",
            String(resource.audio.rate),
            "-o",
            source,
            item.text,
          ],
        ],
        [
          "afconvert",
          ["-f", "m4af", "-d", "aac", "-b", "64000", source, encoded],
        ],
      ]) {
        const result = spawnSync(command, args, { encoding: "utf8" });
        if (result.status !== 0)
          throw new Error(
            `${command} 生成失败：${result.stderr || result.error || "请检查声音是否可用"}`,
          );
      }
      fs.copyFileSync(encoded, output);
      manifest.files[key] = {
        fingerprint,
        digest: audioDigest(fs.readFileSync(output)),
        generatedAt: new Date().toISOString(),
      };
      generated++;
    }
  }
  fs.mkdirSync(path.dirname(manifestFile), { recursive: true });
  fs.writeFileSync(
    `${manifestFile}.pending`,
    JSON.stringify(manifest, null, 2) + "\n",
  );
  fs.renameSync(`${manifestFile}.pending`, manifestFile);
  console.log(`新增音频 ${generated} 个，已有音频 ${existing} 个。`);
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
