"""Store verified elite classifications by race ID, with a source for each table."""
import argparse
import json
import re
import subprocess
import unicodedata
from datetime import datetime, timedelta
from html import unescape
from io import BytesIO
from pathlib import Path
from zoneinfo import ZoneInfo

from pypdf import PdfReader

CONTENT = Path(__file__).resolve().parents[1] / 'content'
TARGET = CONTENT / 'rider-results.json'
CALENDAR = json.loads((CONTENT / 'calendar.json').read_text())
TODAY = datetime.now(ZoneInfo('Europe/Brussels')).date()
SERIES = {
    'UCI Wereldbeker ': 'https://www.ucicyclocrossworldcup.com',
    'Superprestige ': 'https://www.superprestigecyclocross.be',
}
X2O = {'Oudenaarde': 'koppenbergcross.be', 'Hamme-Zogge': 'bollekescrosshammezogge.be',
       'Hofstade': 'plagecross.be', 'Loenhout': 'azencross.be', 'Baal': 'gpsvennys.be',
       'Brussels': 'universitiescyclocross.be'}
CATEGORIES = {'women': 'Vrouwen', 'men': 'Mannen'}
MONTHS = 'januari februari maart april mei juni juli augustus september oktober november december'.split()


def download(url):
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '20', url])


def key(name):
    return ''.join(c for c in unicodedata.normalize('NFD', name.lower()) if c.isascii() and c.isalnum())


def rider(raw):
    parts = unescape(raw).strip('* ').split()
    index = next(i for i, part in enumerate(parts) if not part.isupper())
    surname = [part.lower() if part in ('VAN', 'DER', 'DE', 'DEN', 'VON') else part.title()
               for part in parts[:index]]
    return ' '.join(parts[index:] + surname)


def pdf_rows(text, category, day, world_cup):
    if world_cup:
        if (day.strftime('%d %b %Y').upper() not in text or 'Individual Results' not in text
                or ('Women Elite' if category == 'women' else 'Men Elite') not in text):
            raise ValueError('Verkeerde wereldbekeruitslag')
        pattern = r'^(?:(\d+)\. )?\d+ (?:\* +)?(.+?)\2{3}(?: |$)'
        count = int(re.search(r'Entries / Nations.*?\n(\d+)', text)[1])
    else:
        if day.strftime('%d/%m/%Y') not in text or 'UITSLAG' not in text:
            raise ValueError('Verkeerde Superprestige-uitslag')
        pattern = r'^(?:(\d+) )?\d+ (.+?) [A-Z]{3}\d{8} '
        count = int(re.search(r'#Dln: (\d+)', text)[1])
    matches = list(re.finditer(pattern, text, re.M))
    rows = []
    for i, match in enumerate(matches):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        block = text[match.start():end].split('Entries / Nations')[0].split('#Dln:')[0]
        position = match[1] or re.search(r'\b(DNF|DNS|DSQ)', block)[1]
        rows.append([rider(match[2]), position])
    if len(rows) != count:
        raise ValueError('Onvolledige uitslag')
    return rows


def organizer(event, category, day, pages):
    name = event['name']
    label = CATEGORIES[category]
    prefix = next((p for p in SERIES if name.startswith(p)), None)
    if prefix:
        origin = SERIES[prefix]
        if origin not in pages:
            html = download(origin + '/nl/uitslagen').decode()
            pages[origin] = html.split(f'data-year="{CALENDAR["season"]}"', 1)[1].split('data-year=', 1)[0]
        place = key(name.removeprefix(prefix).split(' - ')[0])
        sections = pages[origin].split('class="accordion--uitslagen-location">')[1:]
        section = next(s for s in sections if key(s.split('<')[0]) == place and
                       f'>{day.strftime("%d/%m/%y")}<' in s)
        block = re.split(fr'Elite {label}(?: &amp; U23)?\s*:', section, maxsplit=1)[1].split('<h3>')[0]
        url = re.search(r'<a href="([^"]+)" target="_blank">Bekijk', block)[1]
        if not url.startswith(origin + '/'):
            raise ValueError('Onverwachte bron')
        document = PdfReader(BytesIO(download(url)))
        text = '\n'.join(page.extract_text() for page in document.pages)
        return url, pdf_rows(text, category, day, prefix == 'UCI Wereldbeker ')
    if name.startswith('X2O Trofee '):
        place = name.removeprefix('X2O Trofee ').split(' - ')[0]
        if place in X2O:
            url = f'https://{X2O[place]}/uitslagen-elite-{label.lower()}/'
            html = download(url).decode()
            if f'>{day.day} {MONTHS[day.month - 1]} {day.year}<' not in html or f'Elite {label}<' not in html:
                raise ValueError('Verkeerde X2O-uitslag')
            rows = []
            for item in html.split('class="standing-row-pos">')[1:]:
                raw = re.search(r'<h5>([^<]+)</h5>', item)[1]
                position = item.split('<')[0].strip()
                if position:
                    rows.append([rider(raw), position])
            return url, rows
    return None


def cyclocross24(race, category):
    url = f'https://cyclocross24.com/nl/race/{race["id"]}/'
    html = download(url).decode()
    if 'Elite ' + CATEGORIES[category] not in html.split('</title>')[0]:
        raise ValueError('Verkeerde categorie')
    rows = []
    for block in html.split("r1_result' data-rider=")[1:]:
        item = block.split('</tr>', 1)[0]
        pos = re.search(r"class='res_position\s*'>([^<]+)", item)[1]
        link = re.search(r"href='/nl/rider/([^/]+)/' class='rurl'>([^<]+)", item)
        rows.append([rider(link[2]), pos, link[1]])
    return url, rows


def verified(race, result):
    url, rows = result
    if not rows or rows[0][1] != '1' or (race.get('winner') and key(rows[0][0]) != key(race['winner'])):
        raise ValueError('Winnaar wijkt af van de kalender')
    seen = set()
    for i, row in enumerate(rows, 1):
        name, position = row[:2]
        if not name or key(name) in seen or position not in (str(i), 'DNF', 'DNS', 'DSQ', 'OTL'):
            raise ValueError(f'Onvolledige rangschikking bij {name} ({position})')
        seen.add(key(name))
    entries = []
    for name, position, *external in rows:
        entry = {'name': name, 'position': position}
        if external:
            entry['external'] = external[0]
        entries.append(entry)
    return {'source': url, 'rows': entries}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    results = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    updated = False
    calendar_updated = False
    pages = {}
    for event in reversed(CALENDAR['events']):
        for category in CATEGORIES:
            race = event.get(category)
            if not race or race.get('cancelled'):
                continue
            official = event['name'].startswith(tuple(SERIES))
            if not race.get('winner') and not official:
                continue
            day = datetime.fromisoformat(race['date']).date()
            if not TODAY - timedelta(days=7) <= day <= TODAY:
                continue
            race_id = str(race['id'])
            if race_id in results and not args.check:
                continue
            try:
                try:
                    result = organizer(event, category, day, pages)
                except (ValueError, KeyError, TypeError, IndexError, StopIteration, subprocess.CalledProcessError) as error:
                    print(f'{race_id}: {error}')
                    result = None
                if (not result or not result[1]) and not race.get('winner'):
                    continue
                if not result or not result[1]:
                    result = cyclocross24(race, category)
                results[race_id] = verified(race, result)
                if not race.get('winner'):
                    # The dated official elite PDF can arrive before the calendar feed.
                    race['winner'] = result[1][0][0]
                    calendar_updated = True
                updated = True
                print(event['name'], category, len(result[1]), result[0])
            except (ValueError, KeyError, TypeError, IndexError, StopIteration, subprocess.CalledProcessError) as error:
                print(f'{race_id}: {error}')
    if not args.check and updated:
        TARGET.write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    if not args.check and calendar_updated:
        (CONTENT / 'calendar.json').write_text(json.dumps(CALENDAR, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
