#!/usr/bin/env python3
"""Builds living-classical.json, the data behind living-classical.html.

Reads   the Programming History tab of Tyler's scheduler, and, for a show that is new on the page,
        the monthly tab, which says where Hour 1 ends.
Writes  only Living Classical shows (LC-...) whose first day has come. Nothing about later shows,
        and nothing from the private columns, is ever written or printed.

The sheet's address comes from the repository secret LC_SHEET_ID, because this repository is public.
Descriptions, collages and odd Mixcloud addresses of past shows are kept from the last file.
"""
import csv, datetime as dt, io, json, os, re, sys, urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

OUT = Path(__file__).resolve().parent.parent / 'living-classical.json'
HISTORY = '414041850'                                     # the Programming History tab
LABELS = {**dict.fromkeys(['Albany', 'Albany/Troy', 'Troy', 'Troy/Albany'], 'Albany Records'),
          'Cantaloupe': 'Cantaloupe Music', 'Cedille': 'Cedille Records', 'DaCapo': 'Dacapo Records',
          'Deutsche Grammop': 'Deutsche Grammophon', 'In a Circle Records': 'In A Circle Records',
          'Innova': 'Innova Recordings', 'London Decca': 'Decca', 'LondonDecc': 'Decca', 'Navona': 'Navona Records',
          'New World Recordings': 'New World Records', 'Self Published': 'Self-published'}   # sheet -> page


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'LooseLeafTransmissions site builder'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def curl(s):
    """Straight quotes to printed ones."""
    s = re.sub(r"(?<=\w)'", '’', (s or '').strip())
    s = re.sub(r"(^|[\s(\[/–—“-])'(?=\w)", r'\1‘', s)
    return re.sub(r'(^|[\s(\[/–—-])"', r'\1“', s).replace('"', '”').replace("'", '’')


def people(s):
    s = (s or '').strip()
    if s.startswith('(') and s.endswith(')') and s.count('(') == 1:
        s = s[1:-1]
    return '; '.join(curl(x) for x in s.split(';') if x.strip())


def number(code):
    m = re.fullmatch(r'LC-(SP)?0*(\d+)', code.strip())
    return ('S' + m.group(2) if m.group(1) else int(m.group(2))) if m else None


def piece(r):
    c, en = r['Conductor'], [x.strip() for x in r['Ensemble'].split(';') if x.strip()]
    if re.search(r'Quartet|Ensemble|, ', c):               # an ensemble typed in the Conductor column
        en += [c] if c not in en else []
        c = ''
    label = r['Label']
    return dict(t=curl(r['Piece Title']), w=people(re.sub(r'(?<=Montgomery) and ', '; ', r['Composer'])), o=people(r['Soloist']),
                e='; '.join(map(curl, en)), d=curl(c), a=curl(r['Album Title']), l=curl(LABELS.get(label, label)))


def history(text, today):
    shows = {}
    for r in csv.DictReader(io.StringIO(text)):
        r = {(k or '').strip(): (v or '').strip() for k, v in r.items() if isinstance(v, (str, type(None)))}
        n = number(r.get('Episode No.', ''))
        try:
            d = dt.datetime.strptime(r.get('Air Date', ''), '%m/%d/%Y').date().isoformat()
        except ValueError:
            continue
        if n is not None and d <= today and r.get('Piece Title'):
            s = shows.setdefault(n, dict(d=d, n=n, p=[], ids=[]))
            s['d'] = min(s['d'], d)
            s['p'].append(piece(r)); s['ids'].append(r.get('Piece ID', ''))
    return {s['d']: s for s in shows.values()}


def hours(tabs, n):
    """Piece IDs of Hour 1 and Hour 2 from the monthly tab. tabs: lists of rows of text."""
    for rows in tabs:
        at = next((i for i, r in enumerate(rows) if 'Episode Number' in r[:2] and n in map(number, r[1:3])), None)
        if at is None:
            continue
        found, h = ([], []), None
        for r in rows[at + 1:]:
            r = r + [''] * 5
            if 'Episode Number' in r[:2]:
                break
            if re.fullmatch(r'HOUR [12]', r[0].strip().upper()):
                h = int(r[0].strip()[-1]) - 1
            elif h is not None and r[2] and r[2] != 'Piece ID' and r[4]:
                found[h].append(r[2])
        if found[0] and found[1]:
            return found
    return None


def workbook(data):
    import openpyxl
    text = lambda v: '' if v is None else str(int(v)) if isinstance(v, float) and v == int(v) else str(v).strip()
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    for ws in wb.worksheets:
        if re.match(r'20\d\d-\d\d ', ws.title):
            yield [[text(v) for v in r] for r in ws.iter_rows(max_col=5, values_only=True)]


def build(shows, old, tabs):
    """tabs: function that returns the monthly tabs; called only when a show has no hour split yet."""
    was, out, loaded = {s['d']: s for s in old.get('shows', [])}, [], None
    for d in sorted(shows, reverse=True):
        s, prev = shows[d], was.get(d, {})
        ids, new = s.pop('ids'), dict(prev, **s)
        if 'h' not in prev or prev.get('guess') or len(prev.get('p', [])) != len(s['p']):
            if loaded is None:
                try:
                    loaded = tabs()
                except Exception as e:
                    print('Monthly tabs:', type(e).__name__, file=sys.stderr); loaded = []
            two = hours(loaded, s['n'])
            if two and sorted(two[0] + two[1]) == sorted(ids):
                left = list(zip(ids, s['p'])); order = []
                for i in two[0] + two[1]:
                    k = next(k for k, x in enumerate(left) if x[0] == i); order.append(left.pop(k)[1])
                new['p'], new['h'] = order, len(two[0]); new.pop('guess', None)
            elif two:
                new['h'] = min(len(two[0]), len(s['p'])); new['guess'] = 1
            else:
                new['h'] = (len(s['p']) + 1) // 2; new['guess'] = 1
        elif [x['t'] for x in prev['p']] != [x['t'] for x in s['p']] and sorted(x['t'] for x in prev['p']) == sorted(x['t'] for x in s['p']):
            new['p'] = sorted(s['p'], key=lambda x: [y['t'] for y in prev['p']].index(x['t']))   # keep the running order
        out.append(new)
    return dict(shows=out)


def main():
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    sid = os.environ.get('LC_SHEET_ID', '').strip()
    sid = (re.search(r'/d/([\w-]+)', sid) or re.match(r'([\w-]+)', sid) or [None, ''])[1]
    if not sid:
        return print('LC_SHEET_ID is not set yet, so nothing was changed.')
    base, today = f'https://docs.google.com/spreadsheets/d/{sid}/export', dt.datetime.now(ZoneInfo('America/New_York')).date().isoformat()
    try:
        text = get(f'{base}?format=csv&gid={HISTORY}').decode('utf-8-sig')
    except Exception as e:
        sys.exit('Scheduler: ' + type(e).__name__)            # never print the address
    shows = history(text, today)
    if len(shows) < len(old.get('shows', [])):
        sys.exit('The scheduler came back with fewer shows than before, so nothing was changed.')
    data = build(shows, old, lambda: list(workbook(get(f'{base}?format=xlsx'))))
    OUT.write_text('{"shows": [\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in data['shows']) + '\n]}\n')
    print(len(data['shows']), 'shows, newest', data['shows'][0]['d'], '| hour split unsure:', [s['d'] for s in data['shows'] if s.get('guess')])


if __name__ == '__main__':
    main()
