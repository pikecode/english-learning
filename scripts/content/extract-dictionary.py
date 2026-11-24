"""Extract dictionary candidates for transcribed source forms, without publishing student content."""
import csv
import hashlib
import json
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
def read_json(relative):
    return json.loads((ROOT / relative).read_text())
def normalize(text):
    return ' '.join(text.replace('’', "'").casefold().split())
source = read_json('resources/reference/ecdict/source.json')
raw = ROOT / source['files']['ecdict.csv']['path']
if not raw.exists():
    raise RuntimeError('先执行 python3 scripts/content/download-dictionary.py')
if hashlib.sha256(raw.read_bytes()).hexdigest() != source['files']['ecdict.csv']['sha256']:
    raise ValueError('Dictionary snapshot digest mismatch')
inputs = [
    ('resources/reviewed/curriculum-vocabulary-index.json', 'resources/drafts/curriculum-dictionary-candidates.json', 'national-main-list-transcribed-supplements-pending'),
    ('resources/reviewed/supplementary-lexical-index.json', 'resources/drafts/supplementary-dictionary-candidates.json', 'national-supplementary-index-transcribed'),
    ('resources/drafts/2027-added-vocabulary-candidates.json', 'resources/drafts/2027-dictionary-candidates.json', 'target-year-scope-unverified'),
]
needed = set()
for input_file, _, _ in inputs:
    for entry in read_json(input_file)['entries']:
        needed.update(normalize(form) for form in entry.get('forms', [entry.get('headword', entry.get('headwordCandidate'))]))
found = {}
with raw.open(encoding='utf-8-sig', newline='') as stream:
    for row in csv.DictReader(stream):
        key = normalize(row['word'])
        if key in needed:
            found.setdefault(key, []).append({field: row.get(field, '') for field in ['word', 'phonetic', 'translation', 'definition', 'pos', 'exchange', 'tag']})
for input_file, output_file, status in inputs:
    dataset = read_json(input_file)
    entries = []
    missing = []
    matched = 0
    translated = 0
    phonetic = 0
    missing_translation = []
    for entry in dataset['entries']:
        forms = entry.get('forms', [entry.get('headword', entry.get('headwordCandidate'))])
        matches = [{ 'form': form, 'records': found[normalize(form)] } for form in forms if normalize(form) in found]
        if matches:
            matched += 1
        else:
            missing.append(entry.get('headword', entry.get('headwordCandidate')))
        has_chinese = any(re.search(r'[㐀-鿿]', record['translation']) for match in matches for record in match['records'])
        has_phonetic = any(record['phonetic'].strip() for match in matches for record in match['records'])
        translated += int(has_chinese)
        phonetic += int(has_phonetic)
        if not has_chinese:
            missing_translation.append(entry.get('headword', entry.get('headwordCandidate')))
        entries.append({'hasChineseTranslation': bool(has_chinese), 'hasPhonetic': bool(has_phonetic), 'sourceEntryId': entry['id'], 'headword': entry.get('headword', entry.get('headwordCandidate')), 'matches': matches, 'reviewStatus': 'unreviewed-dictionary-candidate'})
    result = {
        'version': 1, 'status': 'authoring-candidates-not-student-content', 'scopeStatus': status,
        'sourceIndex': input_file, 'sourceIndexSha256': hashlib.sha256((ROOT / input_file).read_bytes()).hexdigest(),
        'dictionary': {'repository': source['repository'], 'commit': source['commit'], 'sha256': source['files']['ecdict.csv']['sha256'], 'upstreamDeclaredLicense': source['upstreamDeclaredLicense'], 'licenseFile': 'resources/reference/ecdict/LICENSE'},
        'entryCount': len(entries), 'matchedEntryCount': matched, 'entriesWithChineseTranslation': translated, 'entriesWithPhonetic': phonetic, 'missingChineseTranslation': missing_translation, 'unmatchedHeadwords': missing,
        'notes': ['Dictionary translations, phonetics and morphology require contextual and teaching review.', 'Upstream exam tags do not establish Shanghai target-year requirements.', 'Matching an entry is not a learning or mastery record.'],
        'entries': entries,
    }
    (ROOT / output_file).write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(f'{output_file}: {matched}/{len(entries)} entries matched; {len(missing)} need manual lookup')
