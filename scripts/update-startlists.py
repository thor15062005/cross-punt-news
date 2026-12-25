"""Synchronise the elite entry lists linked by Cyclocross24, excluding substitutes."""
import json
import re
import subprocess
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
from zoneinfo import ZoneInfo

from pypdf import PdfReader

CONTENT = Path(__file__).resolve().parents[1] / 'content'
TARGET = CONTENT / 'startlists.json'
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


def download(url):
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '25', '--retry', '1', url])


def list_url(event, category, season):
    race = event[category]
    source = f'https://cyclocross24.com/nl/race/{race["id"]}/'
    try:
        page = download(source).decode()
        if f'Elite {CATEGORIES[category]}' not in page.split('</title>')[0]:
            raise ValueError('Wrong category')
        block = page.split('Deelnemers</h3>', 1)[1].split('</div>', 1)[0]
        link = re.search(r"""href=['"](https://[^'"]+\.pdf(?:\?[^'"]*)?)['"]""", block)
        if link:
            return link[1]
    except (subprocess.CalledProcessError, IndexError, ValueError) as error:
        print(f'{source}: {error}')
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
    if not names or len(set(names)) != len(names):
        raise ValueError('Empty or duplicate entries')
    return sorted(names)


def main():
    calendar = json.loads((CONTENT / 'calendar.json').read_text())
    today = datetime.now(ZoneInfo('Europe/Brussels')).date()
    lists = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    errors = []
    for event in calendar['events']:
        if not event['name'].startswith((*ORGANISERS, 'X2O Trofee ', 'Belgisch Kampioenschap ', 'UCI Wereldkampioenschap ')):
            continue
        for category in CATEGORIES:
            race = event[category]
            date = datetime.fromisoformat(race['date']).date()
            if race.get('cancelled') or not today <= date <= today + timedelta(days=10):
                continue
            key = str(race['id'])
            try:
                url = list_url(event, category, calendar['season'])
                if not url:
                    print(f'{key}: nog geen deelnemerslijst')
                    lists.pop(key, None)
                    continue
                pdf = PdfReader(BytesIO(download(url)))
                text = '\n'.join(page.extract_text() for page in pdf.pages)
                names = parse_pdf(text, category, race['date'])
                lists[key] = {'source': url, 'riders': names}
                print(f'{key}: {len(names)} deelnemers')
            except Exception as error:
                errors.append(f'{key}: {error}')
    TARGET.write_text(json.dumps(lists, ensure_ascii=False, indent=2) + '\n')
    if errors:
        raise SystemExit('\n'.join(errors))


if __name__ == '__main__':
    main()
