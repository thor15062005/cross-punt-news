"""Read the organisers' standings and publish only complete, current pairs."""
import argparse
import json
import re
import subprocess
from datetime import datetime
from html import unescape
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from pypdf import PdfReader

CONTENT = Path(__file__).resolve().parents[1] / 'content'
TARGET = CONTENT / 'standings.json'
COMPETITIONS = {
    'uci-world-cup': ('UCI Wereldbeker ', 'https://www.ucicyclocrossworldcup.com/nl/klassement'),
    'superprestige': ('Superprestige ', 'https://www.superprestigecyclocross.be/nl/klassement'),
    'x2o-trofee': ('X2O Trofee ', 'https://x2otrofee.be/klassement-elite-'),
}
CATEGORIES = {'women': 'vrouwen', 'men': 'mannen'}


def download(url):
    return subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '30', url])


def pdf_standings(url, season):
    html = download(url).decode()
    current = html.split(f'data-year="{season}"', 1)[1].split('data-year=', 1)[0]
    for category, label in CATEGORIES.items():
        section = current.split(f'Elite {label.title()}:', 1)[1]
        link = re.search(r'<a href="([^"]+)" target="_blank">Bekijk', section)[1]
        if urlparse(link).netloc != urlparse(url).netloc or not link.startswith('https://'):
            raise ValueError('Unexpected standings link')
        pdf = PdfReader(BytesIO(download(link)))
        text = '\n'.join(page.extract_text() for page in pdf.pages)
        yield category, text


def rider_name(raw):
    parts = raw.split()
    index = next(i for i, part in enumerate(parts) if not part.isupper())
    surname = [p.lower() if p in ('VAN', 'DER', 'DE', 'DEN', 'VON') else p.title() for p in parts[:index]]
    return ' '.join(parts[index:] + surname)


def world_cup(text, category, dates):
    if f'{category.title()} Elite' not in text or 'Individual Standings' not in text:
        raise ValueError('Wrong World Cup category')
    date = datetime.strptime(re.search(r'Report created \w+ (\d+ \w+ \d{4})', text)[1], '%d %b %Y').date().isoformat()
    round_number = dates.index(date) + 1
    results = []
    for line in text.splitlines():
        if not re.match(r'^\d+\. ', line):
            continue
        match = re.fullmatch(r'(\d+)\. (?:\d+ )?(.+?) [A-Z]{3} \d{4} (.+) (\d+)', line)
        rank, name, scores, total = match.groups()
        # The timing PDF overlays the same text several times.
        name = re.fullmatch(r'(.+?)\1*', name)[1].lstrip('* ')
        name = rider_name(name)
        points = re.sub(r' \(\d+\)', '', scores).split()
        if len(points) != round_number or int(rank) != len(results) + 1:
            raise ValueError('Incomplete World Cup ranking')
        value = sum(0 if p == '-' else int(re.fullmatch(r'(\d+?)\1{3}', p)[1]) for p in points)
        if not value or total != str(value) * 4:
            raise ValueError('World Cup total mismatch')
        results.append({'name': name, 'value': str(value)})
    return round_number, results


def superprestige(text, category, dates):
    if ('DAMES' if category == 'women' else 'ELITE') not in text:
        raise ValueError('Wrong Superprestige category')
    results = []
    round_number = None
    for line in text.splitlines()[1:]:
        match = re.fullmatch(r'(?:(\d+) )?([^\d]+?) (\d+)((?: \d+)+)', line.strip())
        if not match:
            continue
        position, name, value, scores = match.groups()
        name = re.sub(r' \([A-Za-z]+\)$', '', name)
        points = list(map(int, scores.split()))
        if round_number is None:
            round_number = len(points)
        if len(points) != round_number or sum(points) != int(value):
            raise ValueError('Superprestige total mismatch')
        if position and int(position) != len(results) + 1:
            raise ValueError('Missing Superprestige rider')
        results.append({'name': name, 'value': value})
    if not round_number or datetime.strptime(dates[round_number - 1], '%Y-%m-%d').strftime('%d.%m.%Y') not in text:
        raise ValueError('Missing Superprestige date')
    return round_number, results


def x2o(url, label, dates):
    html = download(url + label + '/').decode()
    # Only the timing link identifies which round the table covers, not the page cache date.
    stamp = re.search(r'acn-timing\.com/[^" ]*/ctx/(\d{8})_x2o/', html)[1]
    date = datetime.strptime(stamp, '%Y%m%d').date().isoformat()
    results = []
    leader = None
    for row in html.split('class="standing-row-pos">')[1:]:
        rank = int(row.split('<', 1)[0])
        name, time = re.findall(r'<h5>([^<]+)</h5>', row.split('</tr>', 1)[0])
        name = rider_name(unescape(name))
        h, m, s = map(int, time.split(':'))
        seconds = h * 3600 + m * 60 + s
        if leader is None:
            leader = seconds
        gap = seconds - leader
        if gap < 0 or rank > len(results) + 1:
            raise ValueError('Invalid X2O timing')
        value = time if not results else f'{gap // 60}:{gap % 60:02}'
        results.append({'name': name, 'value': value})
    return dates.index(date) + 1, results


def refresh(key, url, dates, season, saved):
    if key == 'x2o-trofee':
        data = {category: x2o(url, label, dates) for category, label in CATEGORIES.items()}
    else:
        parse = world_cup if key == 'uci-world-cup' else superprestige
        data = {category: parse(text, category, dates) for category, text in pdf_standings(url, season)}
    rankings = {}
    for category, (round_number, results) in data.items():
        print(f'{key} {category}: manche {round_number}, {len(results)} renners')
        if not results:
            raise ValueError(f'Incomplete data for {category}')
        if round_number > len(dates):
            raise ValueError('Invalid round')
        rankings[category] = {'round': round_number, 'total': len(dates),
                              'date': dates[round_number - 1], 'results': results}
    if rankings['women']['round'] < saved['women']['round']:
        raise ValueError('Older standings than published')
    if rankings['women']['round'] != rankings['men']['round']:
        raise ValueError('Different rounds')
    return rankings


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Check all sources without writing changes')
    check = parser.parse_args().check
    today = datetime.now(ZoneInfo('Europe/Brussels')).date().isoformat()
    snapshot = json.loads(TARGET.read_text())
    events = json.loads((CONTENT / 'calendar.json').read_text())['events']
    errors = []
    for key, (prefix, url) in COMPETITIONS.items():
        dates = sorted(e['women']['date'] for e in events if e['name'].startswith(prefix))
        saved = snapshot['rankings'][key]
        expected = sum(date <= today for date in dates)
        if not check and expected <= saved['women']['round']:
            print(f'{key}: up-to-date through round {saved["women"]["round"]}')
            continue
        try:
            rankings = refresh(key, url, dates, snapshot['season'], saved)
            if rankings['women']['round'] < expected:
                raise ValueError('Waiting for current round')
            if rankings['women']['round'] > saved['women']['round']:
                snapshot['rankings'][key] = rankings
        except Exception as error:
            errors.append(f'{key}: {error}')
    if not check:
        TARGET.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n')
    if errors:
        raise SystemExit('\n'.join(errors))


if __name__ == '__main__':
    main()
