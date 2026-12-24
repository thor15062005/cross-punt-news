"""Synchronise both elite calendars without depending on article publication."""
import json
import subprocess
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo

TARGET = Path(__file__).resolve().parents[1] / 'content' / 'calendar.json'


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
    main()
