const fs = require('node:fs');
const path = require('node:path');
// Upstream 1.12.0 loads a sibling sheet with import.meta.resolve, which Turbopack
// does not preserve. Bundle that dependency's CSS into the same lazy module.
module.exports = function switchStyles(source) {
  const sheetPath = path.join(path.dirname(this.resourcePath), 'input-switch-polyfill.css');
  this.addDependency(sheetPath);
  const original = "fetch(import.meta.resolve('./input-switch-polyfill.css'))\n    .then((r) => r.text())";
  if (!source.includes(original)) throw new Error('Switch polyfill changed: review the stylesheet adapter before upgrading.');
  return source.replace(original, `Promise.resolve(${JSON.stringify(fs.readFileSync(sheetPath, 'utf8'))})`);
};
