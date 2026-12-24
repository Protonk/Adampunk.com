"""Rebuild record.json from the two public Scripps PDFs with Poppler.

Run python3 src/bee/record.py results.pdf prelims.pdf > public/bee/record.json
The site reads the checked-in file. Neither Python nor Poppler runs in the build.
"""

import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

SOURCES = {
    'results': 'https://www.thesesquipedalian.com/index.php/download_file/view_inline/109',
    'prelims': 'https://cdn.spellingbee.com/bee/summary_results_for_the_prelims.pdf?1510753=',
    'cut': 'https://spellingbee.com/blog/next-finalists',
    'live': 'https://www.theguardian.com/sport/live/2019/may/30/spelling-bee-live-tv-espn',
}
HASHES = {
    'results': 'f70efa67d323badc0a31d5c095e04fe466cf74d964d0064329be55689711841a',
    'prelims': '7808d58303e8343ba81c245dc11d482a7c47507958796cc0b93c73c0e1888930',
}
NOTES = [
    'Turns follow the order printed in the Scripps report dated May 31, 2019. '
    'Page is one-based in results. Names and numbers come from round 2. '
    'The report gives local round boundaries only. Individual timestamps are unknown.',
    'Word includes approved forms separated by commas. Given includes printed accents '
    'and is null for an empty cell. Correct follows the Error column.',
    'Written items are shared prompts. Results p. 1 covers items 1–24. Prelims also '
    'reports items 25 and 26, credited in rounds 2 and 3. Vocabulary words are topic '
    'labels. No individual written scores or responses are inferred.',
    'Cut means a correct oral turn in round 3 followed by no round 4 appearance. '
    'The prelims sheet gives the 50 qualifiers and threshold of 30 out of 36. '
    'This was a collective decision.',
    'The Guardian liveblog supplies context for rounds 9–20. The sheets take '
    'precedence for names, forms and outcomes. Round 10 had two eliminations. '
    'In rounds 12 and 14, #252 received murrelet and Rassenkreis.',
]


def read_pdf(key, path):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != HASHES[key]:
        raise ValueError(f'Expected the {key} edition from {SOURCES[key]}')
    return subprocess.check_output(
        ['pdftotext', '-layout', '-enc', 'UTF-8', path, '-'], encoding='utf-8'
    )


def written_items(prelims):
    part = prelims.split('Round One Spelling Words')[1].split('Round One Vocabulary')[0]
    words = re.findall(r'(\d+)\. (.+?)(?=\s{2,}|$)', part)
    items = [dict(round=1, number=int(n), type='spelling', word=w.strip()) for n, w in words]
    # The summary prints questions. Transcribe just the focal expressions.
    terms = ['flak', 'restive', 'exculpatory', 'raise Cain', 'ailurophile', 'megillah',
             'pyrosis', 'haymaker', 'cyclopean', 'tritaph', 'artist manqué', 'dianoia',
             'verso', 'dromomania']
    for n, term in enumerate(terms, 13):
        items.append(dict(round=max(1, n-23), number=n, type='vocabulary', word=term))
    assert [item['number'] for item in items] == list(range(1, 27))
    return items


def oral_turns(pages):
    names, turns = {}, []
    for page, text in enumerate(pages, 1):
        if 'Given' not in text:
            continue
        r = int(re.search(r'Summary of Round (\d+)', text)[1])
        table = text.split('Given')[1].split('Summary Statistics')[0]
        for line in table.splitlines()[1:]:
            if not line.strip() or 'Page ' in line or 'available' in line:
                continue
            if not re.match(r'^\s*\d+\s', line):
                # A wrapped cell continues either the sponsor or the list of forms.
                if len(line) - len(line.lstrip()) not in (37, 38):
                    turns[-1]['word'] += ' ' + line.strip()
                continue
            raw, name, _, word, given, *errors = re.split('  +', line.strip())
            n = int(raw)
            if r == 2:
                names[n] = name
            assert names[n] == name
            if given == 'E' and not errors:
                given, errors = None, ['E']
            assert errors in ([], ['E'])
            row = dict(round=r, number=n, word=word, given=given, correct=not errors,
                       page=page, turn=len(turns)+1)
            if given is None:
                row['note'] = 'Blank spelling given in report'
            if (r, n) == (2, 30):
                row['note'] = 'Accepted as printed despite difference'
            turns.append(row)
    assert len(turns) == 1390
    last = {row['number']: row for row in turns}
    people = []
    for n, name in names.items():
        row = last[n]
        outcome = 'champion' if row['round'] == 20 else 'cut' if row['correct'] else 'miss'
        people.append(dict(number=n, name=name, last=row['round'], outcome=outcome))
    return people, turns


def statistics(pages):
    rounds = []
    for r in range(2, 21):
        group = '\n'.join(p for p in pages if f'Summary of Round {r}:' in p)

        def field(label):
            return re.search(re.escape(label) + r':[ \t]*(.*)', group)[1].strip()

        rounds.append(dict(round=r, start=field('Round starting time'),
                           end=field('Round ending time'),
                           participating=int(field('Number of spellers participating')),
                           eliminated=int(field('Number of spellers eliminated') or 0),
                           advancing=int(field('Number of spellers advancing'))))
    return rounds


def record(results, summary):
    pages = read_pdf('results', results).split('\f')
    prelims = read_pdf('prelims', summary)
    people, attempts = oral_turns(pages)
    qualifiers = re.findall(r'(\d+) - (.+?)(?=  |\n)', prelims)
    advance = {int(n): name.strip() for n, name in qualifiers}
    assert len(advance) == 50
    assert advance == {p['number']: p['name'] for p in people if p['last'] >= 4}
    return dict(sources=SOURCES, sha256=HASHES, notes=NOTES, written=written_items(prelims),
                people=people, rounds=statistics(pages), attempts=attempts)


if __name__ == '__main__':
    print(json.dumps(record(*sys.argv[1:]), ensure_ascii=False, separators=(',', ':')))
