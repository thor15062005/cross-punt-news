"""Synchronise verified elite entry lists, excluding substitutes."""
import json
import re
import subprocess
from datetime import datetime, timedelta
from html import unescape
from io import BytesIO
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo

from pypdf import PdfReader

CONTENT = Path(__file__).resolve().parents[1] / 'content'
TARGET = CONTENT / 'startlists.json'
TIMES = CONTENT / 'race-times.json'
MONTHS = 'januari februari maart april mei juni juli augustus september oktober november december'.split()
CATEGORIES = {'women': 'Vrouwen', 'men': 'Mannen'}
# Organiser pages provide the same PDF when Cyclocross24 is unavailable to GitHub.
ORGANISERS = {
    'Superprestige': ('www.superprestigecyclocross.be', {
        'Heusden-Zolder': 'heusden-zolder', 'Diegem': 'diegem', 'Gullegem': 'Gullegem',
    }),
    'UCI Wereldbeker': ('www.ucicyclocrossworldcup.com', {
        'Gavere': 'gavere-4', 'Namur': 'namur-5', 'Besançon': 'besancon-2',
        'Zonhoven': 'zonhoven-4', 'Benidorm': 'benidorm-4', 'Hamme': 'hamme',
        'Hoogerheide': 'hoogerheide-6',
    }),
}


BK = 'https://www.belgiancycling.be/disciplines/veldrijden/belgische-kampioenschappen/bk-veldrijden-elite-u23-juniors-u17'
WK = 'https://www.uci.org/competition-hub/2027-uci-cyclo-cross-world-championships/5VLL2BRMbgM6HA3KRXUSyL'
X2O = {
    'Baal': 'https://gpsvennys.be/renners/',
    'Lille': 'https://www.krawatencross.be/sportief/deelnemers',
    'Brussels': 'https://universitiescyclocross.be/nl/renners/',
}


def download(url):
    options = ['--http1.1'] if url.startswith('https://www.belgiancycling.be/') else []
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '25', '--retry', '1', *options, url])


def x2o_url(event, category):
    place = event['name'].split(' - ')[0].removeprefix('X2O Trofee ')
    source = X2O[place]
    page = download(source).decode()
    for href in re.findall(r"""href=['"]([^'"]+\.pdf(?:\?[^'"]*)?)['"]""", page, re.I):
        url = urljoin(source, unescape(href))
        path = urlsplit(url).path.lower()
        if 'junior' in path or 'u23' in path:
            continue
        if not re.search(r'start.?list|deelnemer|renners|participants', path):
            continue
        if category == 'women' and re.search(r'(?<!wo)men|heren|mannen', path):
            continue
        if category == 'men' and re.search(r'women|dames|vrouwen', path):
            continue
        return url
    return None


def list_url(event, category, season, times):
    race = event[category]
    source = f'https://cyclocross24.com/nl/race/{race["id"]}/'
    try:
        page = download(source).decode()
        if f'Elite {CATEGORIES[category]}' not in page.split('</title>')[0]:
            raise ValueError('Wrong category')
        date = datetime.fromisoformat(race['date'])
        label = f'{date.day} {MONTHS[date.month - 1]} {date.year}'
        start = re.search(rf"info_results_low['\"]>{label}, ((?:[01]\d|2[0-3]):[0-5]\d) \(", page)
        if start and start[1] != '00:00':
            times[str(race['id'])] = start[1]
        block = page.split('Deelnemers</h3>', 1)[1].split('</div>', 1)[0]
        link = re.search(r"""href=['"](https://[^'"]+\.pdf(?:\?[^'"]*)?)['"]""", block)
        if link:
            return link[1]
    except (subprocess.CalledProcessError, IndexError, ValueError) as error:
        print(f'{source}: {error}')
    if event['name'].startswith('X2O Trofee '):
        return x2o_url(event, category)
    for prefix, (domain, slugs) in ORGANISERS.items():
        if not event['name'].startswith(prefix + ' '):
            continue
        place = event['name'][len(prefix) + 1:]
        if place not in slugs:
            return None
        page = download(f'https://{domain}/nl/kalender/{season}/{slugs[place]}').decode()
        section = page.split(f'Elite {CATEGORIES[category]}</p>', 1)[1].split('next-race-programma-title', 1)[0]
        link = re.search(r'href="(https://[^"]+/file_participants/[^"]+\.pdf[^"]*)"', section)
        return link[1] if link else None
    return None


def rider_name(raw):
    parts = raw.split()
    first = next(i for i, part in enumerate(parts) if not part.replace('ß', 'SS').isupper())
    if not first:
        raise ValueError('Missing surname')
    surname = [part.lower() if part in ('VAN', 'DER', 'DE', 'DEN', 'VON') else part.title()
               for part in parts[:first]]
    return ' '.join([parts[first], *surname])


def parse_pdf(text, category, date):
    day = datetime.fromisoformat(date)
    if 'STARTLIST' in text:
        if not re.search(rf'STARTLIST {category.upper()}\b', text) or day.strftime('%d/%m/%Y') not in text:
            raise ValueError('Wrong startlist date or category')
        rows = re.findall(r'^(\d+) (.+?) \d{11}\b', text, re.M)
        if len(rows) != len(re.findall(r'\b\d{11}\b', text)):
            raise ValueError('Incomplete startlist')
        names = [rider_name(raw) for _, raw in rows]
    else:
        if f'{category.title()} Elite' not in text or day.strftime('%d %b %Y').upper() not in text:
            raise ValueError('Wrong entry list date or category')
        count = int(re.search(r'Entries / Nations: (\d+)', text)[1])
        rows = []
        for page in text.split('Nr Name / Team NAT YOB WCS UCI  Nr Name / Team NAT YOB WCS UCI')[1:]:
            page = page.split('Start time:')[0].split('Entries / Nations:')[0]
            page = re.sub(r'\n(?!S- |\d+\b)', ' ', page)
            for line in page.splitlines():
                for part in re.split(r'  (?=(?:S- )?\d{1,3} )', line):
                    match = re.match(r'(S- )?(\d+) (?:(?:CCh|NCh|WCh|WCL|N) )?(?:\* +)?(.+?) [A-Z]{3} (?:19|20)\d{2}', part)
                    if match:
                        rows.append(match.groups())
        if len(rows) != count or len({bib for _, bib, _ in rows}) != count:
            raise ValueError('Incomplete entry list')
        names = [rider_name(raw) for reserve, _, raw in rows if not reserve]
    return checked_names(names)


def checked_names(names):
    if not names or len(set(names)) != len(names):
        raise ValueError('Empty or duplicate entries')
    return sorted(names)


def belgian_entries(category, race):
    label = 'zaterdag' if category == 'women' else 'zondag'
    try:
        page = download(BK).decode()
        link = re.search(rf'href="(https://www.belgiancycling.be/[^"]+\.pdf)"[^>]*>\s*'
                         rf'<span>Deelnemers {label}</span>', page)
        if not link:
            return None
        url = link[1]
    except subprocess.CalledProcessError:
        # Belgian Cycling publishes the day sheets separately from the event page.
        document = '20260010' if category == 'women' else '20260009'
        url = f'https://www.belgiancycling.be/app/uploads/results/2026/{document}-D.pdf'
    pdf = PdfReader(BytesIO(download(url)))
    # The federation prints multiple races in columns, with category headers between groups.
    # The Saturday document carries the weekend date, so use the day's link and the column header.
    names = []
    race_date = datetime.fromisoformat(race['date'])
    weekend_end = race_date + timedelta(days=category == 'women')
    for page in pdf.pages:
        cells = []
        def read_cell(text, cm, tm, font, size):
            if text.strip() and tm[4] > 420:
                cells.append((tm[5], text.strip()))
        text = page.extract_text(visitor_text=read_cell)
        if 'Bilzen-Hoeselt' not in text or not any(
            day.strftime('%d/%m/%Y') in text for day in (race_date, weekend_end)
        ):
            raise ValueError('Wrong Belgian championship')
        active = False
        header = 'Vrouwen - Femmes Elite' if category == 'women' else 'Elite'
        for _, cell in sorted(cells, reverse=True):
            if cell == header:
                active = True
            elif 'Elite2' in cell or 'Elite 2' in cell or 'U23' in cell:
                active = False
            elif active and re.fullmatch(r'[^\d]+', cell):
                names.append(rider_name(cell))
    if not names:
        # A day link can temporarily point to the other day's sheet.
        print(f'{url}: geen elitecategorie voor {category}, vorige bevestigde lijst behouden')
        return None
    return {'source': url, 'riders': checked_names(names)}


def world_entries(category, race):
    # The UCI can also publish separate start sheets in the competition documents.
    page_html = unescape(download(WK).decode()).replace(r'\u0026quot;', '"')
    for href in re.findall(r'(?:"url":"|href=")([^"]+\.pdf[^"]*)"', page_html, re.I):
        path = urlsplit(href).path.lower()
        if 'elite' not in path or not re.search(r'start.?list|entries|entry.?list', path):
            continue
        if category == 'women' and not re.search(r'women|female|\bwe\b', path):
            continue
        if category == 'men' and not re.search(r'(?<!wo)men|(?<!fe)male|\bme\b', path):
            continue
        return pdf_entries(urljoin(WK, href), category, race)

    url = 'https://www.uci.org/api/competition-hub/riders/' + WK.rsplit('/', 1)[1]
    items = []
    page = 1
    while True:
        response = json.loads(download(f'{url}?page={page}&countryCode=&search='))
        if not response['totalItems']:
            return None
        if not response['items'] or response['page'] != page:
            raise ValueError('Incomplete UCI rider list')
        items.extend(response['items'])
        if len(items) >= response['totalItems']:
            break
        page += 1
    if len(items) != response['totalItems']:
        raise ValueError('UCI rider count changed during download')
    names = []
    for rider in items:
        label = (rider.get('format') or '').lower()
        if not re.search(rf'\b{category}\b', label) or not re.search(r'\belite\b', label):
            continue
        if (rider.get('statusCode') or '').upper() in ('DNS', 'RES', 'RESERVE', 'S', 'SUB', 'WITHDRAWN', 'DNF'):
            continue
        names.append(f'{rider["givenName"]} {rider["familyName"].title()}')
    if not names:
        print('UCI: nog geen afzonderlijke elitecategorie beschikbaar')
        return None
    return {'source': WK + '?tab=riders', 'riders': checked_names(names)}


def entries_for(event, category, season, times):
    race = event[category]
    if event['name'].startswith('Belgisch Kampioenschap '):
        return belgian_entries(category, race)
    if event['name'].startswith('UCI Wereldkampioenschap '):
        return world_entries(category, race)
    url = list_url(event, category, season, times)
    if not url:
        return None
    return pdf_entries(url, category, race)


def pdf_entries(url, category, race):
    pdf = PdfReader(BytesIO(download(url)))
    text = '\n'.join(page.extract_text() for page in pdf.pages)
    return {'source': url, 'riders': parse_pdf(text, category, race['date'])}


def main():
    calendar = json.loads((CONTENT / 'calendar.json').read_text())
    today = datetime.now(ZoneInfo('Europe/Brussels')).date()
    lists = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    times = json.loads(TIMES.read_text()) if TIMES.exists() else {}
    errors = []
    for event in calendar['events']:
        featured = event['name'].startswith((*ORGANISERS, 'X2O Trofee ', 'Belgisch Kampioenschap ', 'UCI Wereldkampioenschap '))
        for category in CATEGORIES:
            if category not in event:
                continue
            race = event[category]
            date = datetime.fromisoformat(race['date']).date()
            window = 45 if event['name'].startswith(('Belgisch Kampioenschap ', 'UCI Wereldkampioenschap ')) else 10
            if not featured:
                window = 3
            if race.get('cancelled') or not today <= date <= today + timedelta(days=window):
                continue
            key = str(race['id'])
            try:
                data = entries_for(event, category, calendar['season'], times)
                if not data:
                    print(f'{key}: nog geen deelnemerslijst')
                    if not event['name'].startswith('Belgisch Kampioenschap '):
                        lists.pop(key, None)
                    continue
                lists[key] = data
                print(f'{key}: {len(data["riders"])} deelnemers')
            except Exception as error:
                if featured:
                    errors.append(f'{key}: {error}')
                else:
                    print(f'{key}: {error}')
    TARGET.write_text(json.dumps(lists, ensure_ascii=False, indent=2) + '\n')
    TIMES.write_text(json.dumps(times, indent=2, sort_keys=True) + '\n')
    if errors:
        raise SystemExit('\n'.join(errors))


if __name__ == '__main__':
    main()
