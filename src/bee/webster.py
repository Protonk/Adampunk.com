"""Build the headword concordance, independently of the reviewed walks.

Pass the path to the UTF-8 plain text from https://www.gutenberg.org/ebooks/29765.
The one-based line numbers refer to the pinned text, including its preamble.
"""
from pathlib import Path
from hashlib import sha256
import sys, json, re

directory = Path(__file__).resolve().parents[2] / 'public' / 'bee'
text = Path(sys.argv[1]).read_bytes()
digest = sha256(text).hexdigest()
if digest != '86fb9c28c32008ea288ca4bcf34f4f0d3d11ccf9e0898294d98b73671497f1d3':
    raise SystemExit('Different edition. Check the headers and line numbers before indexing.')
lines = text.decode('utf-8').splitlines()
record = json.loads((directory / 'record.json').read_text())
spellings = {form.lower() for event in record['attempts'] for form in event['word'].split(', ')}
pos = {'n': 'noun', 'a': 'adjective', 'v': 'verb', 'adv': 'adverb',
       'pron': 'pronoun', 'interj': 'interjection'}
hits = {}
for i, line in enumerate(lines):
    if i == 0 or lines[i - 1] or not line.isupper():
        continue
    for form in line.lower().split('; '):
        if form not in spellings:
            continue
        j = i + 1
        while j < len(lines) and lines[j]:
            j += 1
        intro = ' '.join(lines[i+1:j])
        # Stop before any subject, etymology or inflection note.
        head = re.split(r'Etym:|\[|\(|;', intro)[0]
        tag = re.search(r' (adv|pron|interj|a|v|n)\.', head)
        hit = {'line': i+1, 'head': line, 'etymologyLabel': 'Etym:' in intro}
        if tag:
            hit['part'] = pos[tag[1]]
            hit['label'] = tag[1] + '.'
        hits.setdefault(form, []).append(hit)
output = {
    'source': 'Webster’s Unabridged Dictionary · Project Gutenberg 29765 · 2025-07-06',
    'url': 'https://www.gutenberg.org/ebooks/29765',
    'text': 'https://www.gutenberg.org/cache/epub/29765/pg29765.txt',
    'sha256': digest,
    'scope': 'Case-insensitive headword matches only. Line numbers include the header. Parts of speech are machine-read. No Bee sense or root is implied.',
    'headwords': dict(sorted(hits.items()))
}
(directory / 'webster.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(spellings), 'forms,', len(hits), 'matches,', sum(map(len,hits.values())), 'entries')
print(sum(any(k.lower() in hits for k in a['word'].split(', ')) for a in record['attempts']), 'turns')
