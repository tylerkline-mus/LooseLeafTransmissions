#!/usr/bin/env python3
"""Builds micro-maker.json, the data behind micro-maker.html.

Reads   the micro/Maker and music/Maker feeds from Acast, and Tyler's release schedule (Google Sheet).
Writes  every released episode, plus only this week's and next week's upcoming titles and guests.

The sheet's ID comes from the repository secret SCHEDULE_SHEET_ID, because this repository is public
and the sheet lists titles for months ahead. Without it, or if Google can't be reached, guests and ideas
are carried over from the last file and new episodes still appear.
"""
import csv, datetime as dt, email.utils, html, io, json, os, re, sys, urllib.request, xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo

MICRO = 'https://feeds.acast.com/public/shows/66d99821d4991eb8a6d26c47'
MUSIC = 'https://feeds.acast.com/public/shows/65c53fb2f377ea001759df79'
OUT = Path(__file__).resolve().parent.parent / 'micro-maker.json'
NY = ZoneInfo('America/New_York')
ITUNES = '{http://www.itunes.com/dtds/podcast-1.0.dtd}'
SPELLING = {'Gabriel Bolanos': 'Gabriel Bolaños', 'Hannah Boissoneault': 'Hannah Boissonneault'}   # sheet -> as printed in the episode notes
SMALL = re.compile(r'(micro/Maker episodes release|Listen to music/Maker|Support Loose Leaf|Follow us on|micro/Maker is a production|Hosted on Acast)', re.I)


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'LooseLeafTransmissions site builder'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def name(s):
    s = re.sub(r'\s+', ' ', s or '').strip().replace("'", '’')
    s = re.sub(r'[<>&"]', '', s)
    return SPELLING.get(s, s)


def plain(s):
    """Episode notes without the HTML or the standing lines at the end."""
    s = html.unescape(re.sub(r'<[^>]+>', ' ', re.sub(r'(?i)<(br|/p|/div)[^>]*>', '\n', s or '')))
    m = SMALL.search(s)
    s = re.sub(r'\s+', ' ', s[:m.start()] if m else s)
    return re.sub(r'[\s—–-]+$', '', s).strip()


def seconds(s):
    n = 0
    for p in (s or '0').strip().split(':'):
        n = n * 60 + int(float(p))
    return n


def items(xml):
    for it in ET.fromstring(xml).iter('item'):
        t = lambda k: (it.findtext(k) or '').strip()
        enc = it.find('enclosure')
        if enc is None or t(ITUNES + 'episodeType').lower() == 'trailer' or t('title').lower().startswith('trailer'):
            continue
        when = email.utils.parsedate_to_datetime(t('pubDate')).astimezone(NY)
        yield dict(title=t('title'), date=when.date().isoformat(), secs=seconds(t(ITUNES + 'duration')),
                   notes=plain(t('description')), audio=enc.get('url'))


def day(s):
    for f in ('%a, %b %d, %Y', '%m/%d/%Y', '%Y-%m-%d'):
        try:
            return dt.datetime.strptime((s or '').strip(), f).date().isoformat()
        except ValueError:
            pass
    return ''


def schedule(text):
    rows = {}
    for r in csv.DictReader(io.StringIO(text)):
        r = {(k or '').strip(): (v or '').strip() for k, v in r.items() if isinstance(v, (str, type(None)))}
        d = day(r.get('Date'))
        if d:
            rows[d] = dict(n=r.get('Episode #', ''), title=r.get('Episode Title', ''), guest=name(r.get('Guest Name')),
                           code=r.get('Excerpt Code', ''), ideas=[x for x in (r.get('Idea %d' % i, '') for i in (1, 2, 3)) if x])
    return rows


def curl(s):
    """Straight quotes to printed ones."""
    s = re.sub(r"(?<=\w)'|'(?=\d0s)", '’', s)
    return re.sub(r'"([^"]*)"', r'“\1”', re.sub(r"'([^']*)[’']", r'‘\1’', s))


def flat(s):
    return re.sub(r'\W+', '', s).lower()


def build(micro, music, sheet, old, today):
    was = {e['a']: e for e in old.get('episodes', [])}
    by_title = {flat(r['title']): r for r in sheet.values() if r['title']}
    eps = []
    for it in micro:
        m = re.match(r'\s*(\d+)\s*[-–—:]\s*(.+)', it['title'])
        title = (m.group(2) if m else it['title']).strip()
        row, prev = by_title.get(flat(title)) or sheet.get(it['date']) or {}, was.get(it['audio'], {})
        n = row.get('n') if str(row.get('n', '')).isdigit() else prev.get('n') or (m.group(1) if m else 0)
        eps.append(dict(n=int(n), t=curl(title), d=it['date'], s=it['secs'], g=row.get('guest') or prev.get('g') or '',
                        c=row.get('code') or prev.get('c') or '', i=row['ideas'] if row else prev.get('i', []), x=it['notes'], a=it['audio']))
    # two episodes must never share a number, because links use it
    seen = set()
    for e in sorted(eps, key=lambda e: e['d']):
        while e['n'] in seen:
            print('Number used twice:', e['n'], e['t'], file=sys.stderr)
            e['n'] += 1000
        seen.add(e['n'])
    eps.sort(key=lambda e: (e['d'], e['n']), reverse=True)

    end = today + dt.timedelta(days=13 - today.weekday())                       # Sunday of next week
    out = {flat(e['t']) for e in eps} | {e['d'] for e in eps}
    if sheet:
        nxt = [dict(d=d, t=curl(r['title']), g=r['guest']) for d, r in sorted(sheet.items())
               if today.isoformat() <= d <= end.isoformat() and r['title'] and d not in out and flat(r['title']) not in out]
    else:
        nxt = [x for x in old.get('next', []) if x['d'] >= today.isoformat() and x['d'] not in out]

    talks = []
    for it in music:
        m = re.match(r'Ep\.?\s*(\d+)\s*[-–—]\s*(.+)', it['title'])
        if not m:
            continue
        t, part = re.sub(r'\s*(\(Part \d+\))\s*$', '', m.group(2)), re.search(r'\(Part \d+\)\s*$', m.group(2))
        w = re.match(r'(.+) with (.+)$', t)
        talks.append(dict(n=int(m.group(1)), t=curl((w.group(1) if w else t).strip()) + (' ' + part.group(0).strip() if part else ''),
                          d=it['date'], s=it['secs'], g=name(w.group(2)) if w else 'Tyler Kline'))
    return dict(episodes=eps, next=nxt, talks=talks or old.get('talks', []))


def main():
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    micro = list(items(get(MICRO)))
    if len(micro) < len(old.get('episodes', [])) * .9:
        sys.exit('The feed came back with far fewer episodes than before, so nothing was changed.')
    try:
        music = list(items(get(MUSIC)))
    except Exception as e:
        print('music/Maker feed:', type(e).__name__, file=sys.stderr); music = []
    sheet, sid = {}, os.environ.get('SCHEDULE_SHEET_ID', '').strip()
    if sid:
        try:
            sheet = schedule(get(f'https://docs.google.com/spreadsheets/d/{sid}/export?format=csv&gid=0').decode('utf-8-sig'))
        except Exception as e:
            print('Schedule sheet:', type(e).__name__, file=sys.stderr)          # never print the address
    else:
        print('SCHEDULE_SHEET_ID is not set', file=sys.stderr)
    data = build(micro, music, sheet, old, dt.datetime.now(NY).date())
    lines = lambda k: '[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in data[k]) + '\n]'
    OUT.write_text('{\n' + ',\n'.join(f'"{k}": {lines(k)}' for k in data) + '\n}\n')
    print(len(data['episodes']), 'episodes,', len(data['next']), 'coming up,', len(data['talks']), 'full conversations')
    print('No guest:', [e['n'] for e in data['episodes'] if not e['g']][:20], '| no ideas:', [e['n'] for e in data['episodes'] if not e['i']][:20])


if __name__ == '__main__':
    main()
