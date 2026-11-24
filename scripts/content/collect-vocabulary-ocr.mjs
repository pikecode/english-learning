import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const directory = process.argv[2];
if (!directory) throw new Error("请提供分列OCR输出目录。");
const sourceFile = "resources/reference/english-curriculum-standard-2022.pdf";
const pages = [];
for (let page = 105; page <= 135; page++) {
  const lines = JSON.parse(
    fs.readFileSync(path.join(directory, `page-${page}.json`), "utf8"),
  );
  pages.push({
    pdfPage: page,
    printedPage: page - 7,
    lineCount: lines.length,
    lines,
  });
}
const output = {
  version: 1,
  status: "unreviewed-column-ocr",
  method: "macOS Vision; two body columns; language correction disabled",
  source: sourceFile,
  sourceSha256: createHash("sha256")
    .update(fs.readFileSync(sourceFile))
    .digest("hex"),
  pageCount: pages.length,
  lineCount: pages.reduce((sum, page) => sum + page.lineCount, 0),
  countingNote:
    "lineCount is OCR lines, not verified entries or official word count; headings and wrapped lines may remain.",
  pages,
};
fs.mkdirSync("resources/drafts", { recursive: true });
fs.writeFileSync(
  "resources/drafts/curriculum-vocabulary-column-ocr.json",
  JSON.stringify(output, null, 2) + "\n",
);
console.log(
  `分列 OCR 已整理：${output.pageCount} 页、${output.lineCount} 个原始行；仍须逐页核对。`,
);
