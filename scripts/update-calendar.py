"""Synchronise both elite calendars without depending on article publication."""
import json
import re
import sys
import subprocess
from datetime import date, datetime
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo

TARGET = Path(__file__).resolve().parents[1] / 'content' / 'calendar.json'
FEATURED = ('UCI Wereldbeker ', 'Superprestige ', 'X2O Trofee ', 'Belgisch Kampioenschap ', 'UCI Wereldkampioenschap ')


class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.races = {}
        self.row = None
        self.field = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get('class', '').split()
        if tag == 'li' and 'data-race-class' in attrs:
            self.row = {'country': attrs['data-race-country'], 'class': attrs['data-race-class']}
        if self.row is None:
            return
        if tag == 'time':
            self.row['date'] = date.fromisoformat(attrs['datetime']).isoformat()
        if 'cx-cal-truncate' in classes:
            self.field = 'name'
        if 'cx-cal-winner' in classes:
            self.row['id'] = int(attrs['data-race'])
        if 'cx-cal-cancel' in classes:
            self.row['cancelled'] = True
        if 'rurl' in classes:
            self.field = 'winner'

    def handle_data(self, data):
        if self.field:
            self.row[self.field] = self.row.get(self.field, '') + data

    def handle_endtag(self, tag):
        self.field = None
        if tag != 'li' or self.row is None:
            return
        row = self.row
        self.row = None
        name = row.pop('name').strip()
        country = row.pop('country')
        category = row.pop('class')
        key = (name, country, category)
        # Some championships have separate dates, while a two-day cup has two editions.
        if category not in ('CC', 'CM', 'CN'):
            key += (row['date'],)
        if key in self.races or not name or not row['id']:
            raise ValueError(f'Invalid or duplicate race: {key}')
        if 'winner' in row:
            parts = row['winner'].split()
            index = next(i for i, part in enumerate(parts) if not part.isupper())
            surname = ' '.join(
                part.lower() if part in ('VAN', 'DER', 'DEN', 'DE', 'VON') else part.title()
                for part in parts[:index]
            )
            row['winner'] = ' '.join([*parts[index:], surname])
        self.races[key] = row


def load(season, category):
    for language in ('nl/', ''):
        url = f'https://cyclocross24.com/{language}calendar/{season}/{category}/'
        response = subprocess.run(
            ['curl', '-fsSL', '--retry', '2', '--max-time', '30',
             '--user-agent', 'CrossPuntCalendar/1.0 (+https://cross-punt-news.vercel.app/kalender)', url],
            text=True, capture_output=True
        )
        if response.returncode == 0:
            html = response.stdout
            break
        print(f'{url}: {response.stderr.strip()}')
    else:
        raise RuntimeError(f'Could not retrieve {category} calendar')
    if f'/calendar/{season}/' not in html:
        raise ValueError(f'Unexpected season at {url}')
    parser = Calendar()
    parser.feed(html)
    parser.close()
    if not parser.races:
        raise ValueError(f'Empty calendar at {url}')
    if not language and TARGET.exists():
        previous = json.loads(TARGET.read_text())
        names = {event[label]['id']: event['name'] for event in previous['events']
                 for label in ('women', 'men') if label in event}
        return {(names.get(row['id'], key[0]), *key[1:]): row for key, row in parser.races.items()}
    return parser.races


def update_results():
    """Only add a winner if the matching elite result has a finish time."""
    calendar = json.loads(TARGET.read_text())
    now = datetime.now(ZoneInfo('Europe/Brussels'))
    today = now.date().isoformat()
    times = json.loads((TARGET.parent / 'race-times.json').read_text())
    changed = False
    for label, code, title in [('women', 'WE', 'Vrouwen'), ('men', 'ME', 'Mannen')]:
        pending = [event for event in calendar['events'] if not event['name'].startswith(FEATURED)
                   and label in event and event[label]['date'] <= today
                   and not event[label].get('winner') and not event[label].get('cancelled')]
        if not pending:
            continue
        rows = {row['id']: row for row in load(calendar['season'], code).values()}
        for event in pending:
            race = event[label]
            row = rows.get(race['id'])
            if not row or row['date'] != race['date']:
                continue
            if row.get('cancelled'):
                race['cancelled'] = True
                changed = True
                continue
            if not row.get('winner'):
                continue
            url = f'https://cyclocross24.com/nl/race/{race["id"]}/'
            try:
                page = subprocess.check_output(['curl', '-fsSL', '--max-time', '15', url], text=True)
            except subprocess.CalledProcessError:
                continue
            first = re.search(r"<tr class='[^']*r1_result'[^>]*>(.*?)</tr>", page, re.S)
            if not first or f'Elite {title}' not in page.split('</title>')[0]:
                continue
            result = first[1]
            name = re.search(r"class='rurl'>([^<]+)", result)
            finish = re.search(r"class='res_time\s*'>(\d{1,2}:\d{2}(?::\d{2})?)<", result)
            if not name or not finish or not re.search(r"class='res_position\s*'>1<", result):
                continue
            if sorted(unescape(name[1]).casefold().split()) != sorted(row['winner'].casefold().split()):
                continue
            duration = sum(int(part) * 60 ** i for i, part in enumerate(reversed(finish[1].split(':'))))
            if not 1200 <= duration <= 7200:
                continue
            start = times.get(str(race['id']))
            if race['date'] == today and start:
                hours, minutes = map(int, start.split(':'))
                if now.hour * 3600 + now.minute * 60 + now.second < hours * 3600 + minutes * 60 + duration:
                    continue
            race['winner'] = row['winner']
            changed = True
            print(f'{event["name"]} {title}: {race["winner"]}')
    if changed:
        TARGET.write_text(json.dumps(calendar, ensure_ascii=False, indent=2) + '\n')


def main():
    today = datetime.now(ZoneInfo('Europe/Brussels')).date()
    year = today.year if today.month >= 8 else today.year - 1
    season = f'{year}-{year + 1}'
    women = load(season, 'WE')
    men = load(season, 'ME')
    events = []
    for key in women.keys() | men.keys():
        name, country, category = key[:3]
        event = {'name': name, 'country': country, 'class': category}
        for label, races in [('women', women), ('men', men)]:
            if key in races:
                event[label] = races[key]
        events.append(event)
    events.sort(key=lambda e: (min(e[k]['date'] for k in ('women', 'men') if k in e), e['name'], e['country']))
    if TARGET.exists():
        previous = json.loads(TARGET.read_text())
        if previous['season'] == season:
            for label, races in [('women', women), ('men', men)]:
                old = [e[label] for e in previous['events'] if label in e]
                winners = {r['id'] for r in races.values() if 'winner' in r}
                if len(races) < len(old) * .9 or any('winner' in r and r['id'] not in winners for r in old):
                    raise ValueError(f'Incomplete {label} calendar')
    data = {'season': season, 'events': events}
    TARGET.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print(f'{season}: {len(events)} events, {len(women)} WE, {len(men)} ME')


if __name__ == '__main__':
    if sys.argv[1:] == ['--results']:
        update_results()
    else:
        main()
