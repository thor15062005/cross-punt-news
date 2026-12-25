"""Verify the latest Superprestige winners and both rankings on Cross Punt."""
import json
import re
import subprocess
from datetime import datetime
from html import unescape
from pathlib import Path
from zoneinfo import ZoneInfo

content = Path(__file__).resolve().parents[1] / 'content'
today = datetime.now(ZoneInfo('Europe/Brussels')).date().isoformat()
events = json.loads((content / 'calendar.json').read_text())['events']
event = max((e for e in events if e['name'].startswith('Superprestige ') and e['women']['date'] <= today),
            key=lambda e: e['women']['date'])
rankings = json.loads((content / 'standings.json').read_text())['rankings']['superprestige']


def live(path):
    return subprocess.check_output(['curl', '-fsSL', '--max-time', '20',
                                    f'https://cross-punt-news.vercel.app/{path}'], text=True)


for category in ('women', 'men'):
    race = event[category]
    if not race.get('winner') or rankings[category]['date'] != race['date']:
        raise SystemExit(f"{event['name']} {category}: wacht op uitslag en klassement.")

calendar = unescape(live('kalender'))
row = next((r for r in re.findall(r'<tr>.*?</tr>', calendar) if event['name'] in r), '')
standings = unescape(live('klassementen')).split('id="superprestige"')[1].split('</section>')[0]
tables = re.findall(r'<tbody>.*?</tbody>', standings)
if len(tables) != 2:
    raise SystemExit('De twee klassementen ontbreken.')
for category, table in zip(('women', 'men'), tables):
    race = event[category]
    ranking = rankings[category]
    if f"/race/{race['id']}/\">{race['winner']}</a>" not in row:
        raise SystemExit(f'{category}: wacht op kalender.')
    published = re.findall(r'<th scope="row">([^<]+)</th><td>(\d+)</td>', table)
    expected = [(r['name'], str(r['value'])) for r in ranking['results']]
    if published != expected or ranking['date'] not in standings:
        raise SystemExit(f'{category}: wacht op klassement.')
    print(f"{category}: {race['winner']} wint, {expected[0][0]} leidt met {expected[0][1]} punten. Live.")
