import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateParkReadingMap} from './lib/validate-reading-map.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../resources/drafts/multimodal-reading-original.json',import.meta.url),'utf8'));
assert.equal(data.integrationStatus,'draft-not-student-course');
assert.equal(data.reviewStatus,'teaching-review-pending');
validateParkReadingMap(data);
console.log('Original route draft validated; archived source, not imported directly by the student app.');
