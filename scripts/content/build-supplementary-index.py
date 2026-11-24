"""Create a lexical authoring index for non-verbal supplementary tables."""
import hashlib
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
source_file = ROOT / 'resources/reviewed/curriculum-vocabulary-supplements.json'
source = json.loads(source_file.read_text())
entries = []
def add(identifier, kind, forms, row):
    entries.append({'id': identifier, 'kind': kind, 'headword': forms[0], 'forms': forms, 'sourceEntryId': row['id'], 'source': row['source'], 'reviewStatus': 'source-transcribed-teaching-review-pending'})
for row in source['numerals']:
    add(row['id'] + '-cardinal', 'cardinal', [row['cardinal']], row)
    if row['ordinal']:
        add(row['id'] + '-ordinal', 'ordinal', [row['ordinal']], row)
for row in source['calendar']:
    add(row['id'], row['kind'], [row['word']], row)
for row in source['geography']:
    add(row['id'] + '-place', 'place', row['forms'], row)
    if row['related']:
        add(row['id'] + '-related', 'related-geographical-word', [row['related']], row)
for row in source['organizations']:
    add(row['id'], 'organization', [row['abbreviation'], row['expanded']], row)
for row in source['culturalNames']:
    add(row['id'], row['kind'], row['forms'], row)
result = {'version': 1, 'status': 'supplementary-source-transcribed-teaching-review-pending', 'sourceTable': 'resources/reviewed/curriculum-vocabulary-supplements.json', 'sourceTableSha256': hashlib.sha256(source_file.read_bytes()).hexdigest(), 'entryCount': len(entries), 'entries': entries, 'notes': ['This is a derived authoring index of supplementary lexical units.', 'Main-list overlap and aliases prevent direct addition as a unique word-count target.']}
(ROOT / 'resources/reviewed/supplementary-lexical-index.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
print(f'{len(entries)} supplementary lexical units indexed')
