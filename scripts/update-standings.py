"""Update the standings and Superprestige winners from the organisers’ results."""
import argparse
import json
import re
import runpy
import subprocess
import sys
from datetime import datetime
from html import unescape
from io import BytesIO
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from pypdf import PdfReader

CONTENT = Path(__file__).resolve().parents[1] / 'content'
TARGET = CONTENT / 'standings.json'
ARCHIVE = CONTENT / 'race-standings.json'
CALENDAR = CONTENT / 'calendar.json'
COMPETITIONS = {
    'uci-world-cup': ('UCI Wereldbeker ', 'https://www.ucicyclocrossworldcup.com/nl/klassement'),
    'superprestige': ('Superprestige ', 'https://www.superprestigecyclocross.be/nl/klassement'),
    'x2o-trofee': ('X2O Trofee ', 'https://x2otrofee.be/klassement-elite-'),
}
CATEGORIES = {'women': 'vrouwen', 'men': 'mannen'}


def download(url):
    return subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '30', url])


def season_page(url, season):
    html = download(url).decode()
    return html.split(f'data-year="{season}"', 1)[1].split('data-year=', 1)[0]


def superprestige_winners(events, season, today):
    prefix, url = COMPETITIONS['superprestige']
    page = season_page(url.replace('/klassement', '/uitslagen'), season)
    rounds = page.split('class="accordion--uitslagen-location">')[1:]
    if not rounds:
        raise ValueError('Missing Superprestige results')
    for section in rounds:
        place = unescape(section.split('<', 1)[0]).strip()
        stamp = re.search(r'class="accordion--uitslagen-date">([^<]+)', section)[1]
        date = datetime.strptime(stamp.strip(), '%d/%m/%y').date().isoformat()
        if date > today:
            continue
        matches = [event for event in events if event['name'].split(' - ')[0] == prefix + place
                   and event['women']['date'] == date and event['men']['date'] == date]
        if len(matches) != 1:
            raise ValueError(f'No unique calendar match for {place} {date}')
        event = matches[0]
        for category, label in CATEGORIES.items():
            race = event[category]
            if race.get('cancelled'):
                continue
            block = re.search(rf'<h3>Elite {label.title()}\s*:</h3>(.*?)</ol>', section, re.S)
            winner = block and re.search(r'<p>1\. (.+?) \([A-Z]{3}\)</p>', block[1])
            if not winner:
                print(f'{place} {label}: uitslag nog niet beschikbaar')
                continue
            name = unescape(winner[1]).strip()
            if not re.fullmatch(r"[^<>\d]{2,90}", name):
                raise ValueError(f'Invalid winner for {place} {label}')
            print(f'{place} {label}: {name}')
            race['winner'] = name


def pdf_standings(url, season, include_links=False):
    current = season_page(url, season)
    for category, label in CATEGORIES.items():
        section = current.split(f'Elite {label.title()}:', 1)[1]
        link = re.search(r'<a href="([^"]+)" target="_blank">Bekijk', section)[1]
        if urlparse(link).netloc != urlparse(url).netloc or not link.startswith('https://'):
            raise ValueError('Unexpected standings link')
        pdf = PdfReader(BytesIO(download(link)))
        text = '\n'.join(page.extract_text() for page in pdf.pages)
        if include_links:
            top = re.findall(r'<p>\d\. ([^<]+?)\s+\([A-Z]{3}\)</p>\s*<p class="rankings-top-3-time">(\d+)</p>',
                             section.split('<h3>')[0])
            yield category, (text, link, top)
        else:
            yield category, text


def rider_name(raw):
    parts = raw.split()
    index = next(i for i, part in enumerate(parts) if not part.isupper())
    surname = [p.lower() if p in ('VAN', 'DER', 'DE', 'DEN', 'VON') else p.title() for p in parts[:index]]
    return ' '.join(parts[index:] + surname)


def cyclocross24_superprestige(season, category, race, round_number, total):
    """Validate the completed round against the race and every rider's points."""
    code = 'WE' if category == 'women' else 'ME'
    page = download(f'https://cyclocross24.com/nl/standings/superprestige/{season}/{code}/').decode()
    if f"data-race='{race['id']}'" not in page:
        raise ValueError('Onverwachte wedstrijd in het klassement')
    rows = page.split("class='cx-stnd-row'")[1:]
    results = []
    winners = []
    for row in rows:
        position = re.search(r"cx-stnd-pos' role='cell'>(\d+)<", row)[1]
        name = rider_name(unescape(re.search(r"class='rurl'>([^<]+)<", row)[1]))
        value = int(re.search(r"cx-stnd-pts' role='cell'>(\d+)<", row)[1])
        points = re.findall(r"cx-stnd-race' role='cell'>([^<]+)<", row)
        if len(points) != total or points[round_number - 1] == '&nbsp;':
            return None
        scores = [0 if p == '-' else int(p) for p in points[:round_number]]
        if (int(position) != len(results) + 1 or sum(scores) != value
                or any(p != '&nbsp;' for p in points[round_number:])
                or (results and value > int(results[-1]['value']))):
            raise ValueError('Ongeldige Superprestige-stand')
        if scores[-1] == 15:
            winners.append(name)
        results.append({'name': name, 'value': str(value)})
    if len(winners) != 1 or (race.get('winner') and race['winner'] != winners[0]):
        raise ValueError('Winnaar komt niet overeen met het klassement')
    race['winner'] = winners[0]
    print(f"Cyclocross24 {category}: {winners[0]} wint, {results[0]['name']} leidt met {results[0]['value']} punten")
    return {'round': round_number, 'total': total, 'date': race['date'],
            'results': results, 'source': 'Cyclocross24'}


def world_cup(text, category, dates, history=False, top=()):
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
        if name.isupper():
            # Some PDFs omit the first name. Match the organiser's full podium entry.
            index = int(rank) - 1
            if index >= len(top):
                raise ValueError(f'Onvolledige naam in Wereldbekerklassement: {name}')
            full_name, points_total = top[index]
            if not full_name.upper().endswith(' ' + name) or total != points_total * 4:
                raise ValueError(f'Afwijkende naam of punten voor {name}')
            name = full_name
        else:
            name = rider_name(name)
        points = re.sub(r' \(\d+\)', '', scores).split()
        if len(points) != round_number or int(rank) != len(results) + 1:
            raise ValueError('Incomplete World Cup ranking')
        scores = [0 if p == '-' else int(re.fullmatch(r'(\d+?)\1{3}', p)[1]) for p in points]
        value = sum(scores)
        if not value or total != str(value) * 4:
            raise ValueError('World Cup total mismatch')
        results.append({'name': name, 'value': str(value)})
        if history:
            results[-1]['scores'] = scores
    return round_number, results


def superprestige(text, category, dates, history=False):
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
        if history:
            results[-1]['scores'] = points
    if not round_number or datetime.strptime(dates[round_number - 1], '%Y-%m-%d').strftime('%d.%m.%Y') not in text:
        raise ValueError('Missing Superprestige date')
    return round_number, results


def x2o_table(html):
    table = html.split("<div class='standing uitslagen'><table>", 1)[1].split('</table>', 1)[0]
    results = []
    totals = {}
    previous_time = -1
    previous_rank = 0
    for row in table.split('class="standing-row-pos">')[1:]:
        rank = int(row.split('<', 1)[0])
        name, time = re.findall(r'<h5>([^<]+)</h5>', row.split('</tr>', 1)[0])
        name = rider_name(unescape(name))
        if not re.fullmatch(r'\d+:[0-5]\d:[0-5]\d', time):
            raise ValueError('Ongeldige X2O-tijd')
        h, m, s = map(int, time.split(':'))
        seconds = h * 3600 + m * 60 + s
        tied = seconds == previous_time and rank == previous_rank
        if (rank != len(results) + 1 and not tied) or name in totals or seconds < previous_time:
            raise ValueError('Onvolledige of ongeordende X2O-tabel')
        previous_time, previous_rank = seconds, rank
        if not results:
            leader = seconds
        totals[name] = seconds
        gap = seconds - leader
        value = time if not results else f'{gap // 60}:{gap % 60:02}'
        results.append({'name': name, 'value': value})
    return results, totals


def x2o_official(home, url, category, fixtures, expected, saved):
    """The hidden timing link can be stale even when both public tables are current."""
    label = CATEGORIES[category]
    heading = f'Elite {label.title()}'
    page = download(url + label + '/').decode()
    if f'>Klassement - {heading}<' not in page:
        raise ValueError('Verkeerde X2O-categorie')
    results, totals = x2o_table(page)
    top, _ = x2o_table(home.split(f'>{heading}<', 1)[1])
    if len(top) != 3 or results[:3] != top or len(results) < max(5, len(saved['results'])):
        raise ValueError('X2O-tabel onvolledig of afwijkende top drie')

    event = fixtures[expected - 1]
    race = event[category]
    place = event['name'].removeprefix('X2O Trofee ').split(' - ')[0]
    official = runpy.run_path(str(CONTENT.parent / 'scripts' / 'official-results.py'))
    result = official['read_result']({'name': event['name'], 'place': place, 'date': race['date'], 'category': label})
    if not result or not result[0]:
        raise ValueError('Wacht op de officiële uitslag van de manche')
    winner = result[0][0]
    if (race.get('winner') and race['winner'].casefold() != winner['name'].casefold()) or winner['name'] not in totals:
        raise ValueError('X2O-winnaar komt niet overeen')
    duration = official['seconds'](winner['time'])
    times = json.loads((CONTENT / 'race-times.json').read_text())
    starts = json.loads((CONTENT / 'race-starts.json').read_text())
    start = times.get(str(race['id'])) or starts[race['date']][0 if category == 'women' else 1]
    finish = datetime.fromisoformat(race['date'] + 'T' + start).replace(tzinfo=ZoneInfo('Europe/Brussels'))
    if start == '00:00' or result[3].timestamp() <= finish.timestamp() + duration:
        raise ValueError('Uitslag nog niet bevestigd na de finish')

    # Article 4 caps the round deficit at five minutes. Bonuses can only reduce it.
    # Compare absolute times to the previous table so an old table cannot pass as a new round.
    old = saved['results']
    if saved['round'] == expected:
        if [row['value'] for row in results] != [row['value'] for row in old]:
            raise ValueError('X2O-tijden wijken af van de bevestigde stand')
    elif saved['round'] + 1 == expected:
        leader = official['seconds'](old[0]['value'])
        previous = {row['name']: leader + (official['seconds'](row['value']) if i else 0)
                    for i, row in enumerate(old)}
        increments = [total - previous[name] for name, total in totals.items() if name in previous]
        if len(increments) < 5 or any(not duration - 60 <= delta <= duration + 300 for delta in increments):
            raise ValueError('X2O-tijden passen niet bij de laatste manche')
    else:
        raise ValueError('Geen aansluitende X2O-stand om te vergelijken')
    print(f'X2O Trofee {label}: manche {expected} {place}, {len(results)} renners, top drie en uitslag bevestigd')
    return {'date': race['date'], 'round': expected, 'total': len(fixtures), 'source': 'X2O Trofee', 'results': results}


def cyclocross24_x2o(season, category, fixtures, expected):
    """Verify all round IDs and the latest winner when the organiser still shows an older round."""
    code = 'WE' if category == 'women' else 'ME'
    page = download(f'https://cyclocross24.com/nl/standings/x2o-trofee/{season}/{code}/').decode()
    races = page.split("class='cx-cal-row cx-cal-row-standings ")[1:]
    ids = [int(re.search(r"data-race='(\d+)'", row)[1]) for row in races]
    if ids != [event[category]['id'] for event in fixtures]:
        raise ValueError('X2O kalender komt niet overeen')
    completed = [i for i, row in enumerate(races) if "class='cal_results cx-cal-results'" in row]
    if completed != list(range(expected)):
        raise ValueError('X2O wacht op de uitslag van de laatste manche')
    winner = rider_name(unescape(re.search(r"class='rurl'>([^<]+)", races[expected - 1])[1]))
    confirmed = fixtures[expected - 1][category].get('winner')
    if not confirmed or winner.casefold() != confirmed.casefold():
        raise ValueError('X2O winnaar nog niet bevestigd')
    results = []
    previous_gap = 0
    for row in page.split("class='r1_row'")[1:]:
        position = int(re.search(r"stand_position'>(\d+)<", row)[1])
        name = rider_name(unescape(re.search(r"class='rurl'>([^<]+)", row)[1]))
        value = re.search(r"stand_time cx24_points'>([^<]+)", row)[1]
        if position != len(results) + 1 or not re.fullmatch(r'\d+:[0-5]\d:[0-5]\d' if not results else r'\d+:[0-5]\d', value):
            raise ValueError('Ongeldige X2O-stand')
        if results:
            minutes, seconds = map(int, value.split(':'))
            gap = minutes * 60 + seconds
            if gap < previous_gap:
                raise ValueError('Ongeldige X2O-achterstand')
            previous_gap = gap
        results.append({'name': name, 'value': value})
    if len(results) < 5:
        raise ValueError('Onvolledige X2O-stand')
    return {'date': fixtures[expected - 1][category]['date'], 'round': expected,
            'total': len(fixtures), 'source': 'Cyclocross24', 'results': results}


def refresh(key, url, dates, season, saved):
    data = {}
    for category, (text, _, top) in pdf_standings(url, season, include_links=True):
        data[category] = (world_cup(text, category, dates, top=top) if key == 'uci-world-cup'
                          else superprestige(text, category, dates))
    rankings = {}
    for category, (round_number, results) in data.items():
        print(f'{key} {category}: manche {round_number}, {len(results)} renners')
        if not results:
            raise ValueError(f'Incomplete data for {category}')
        if round_number > len(dates):
            raise ValueError('Invalid round')
        rankings[category] = {'round': round_number, 'total': len(dates),
                              'date': dates[round_number - 1], 'results': results}
    if key != 'superprestige' and any(rankings[c]['round'] < saved[c]['round'] for c in CATEGORIES):
        raise ValueError('Older standings than published')
    if rankings['women']['round'] != rankings['men']['round']:
        raise ValueError('Different rounds')
    return rankings


def news_sources(today):
    """Read the same verified standings as the calendar job, including points per round."""
    snapshot = json.loads(TARGET.read_text())
    events = json.loads(CALENDAR.read_text())['events']
    tables = []
    for key, parse in [('uci-world-cup', world_cup), ('superprestige', superprestige)]:
        prefix, url = COMPETITIONS[key]
        fixtures = sorted((event for event in events if event['name'].startswith(prefix)),
                          key=lambda event: event['women']['date'])
        dates = [event['women']['date'] for event in fixtures]
        try:
            for category, (text, pdf, top) in pdf_standings(url, snapshot['season'], include_links=True):
                number, riders = (world_cup(text, category, dates, history=True, top=top)
                                  if key == 'uci-world-cup' else parse(text, category, dates, history=True))
                if len(top) != 3 or top != [(r['name'], r['value']) for r in riders[:3]]:
                    print(f'{key} {category}: klassement en PDF verschillen', file=sys.stderr)
                    continue
                if number < snapshot['rankings'][key][category]['round'] or dates[number - 1] > today:
                    continue
                places = [event['name'].removeprefix(prefix).split(' - ')[0] for event in fixtures]
                following = {'place': places[number], 'date': dates[number]} if number < len(places) else None
                tables.append({'series': prefix.strip(), 'category': CATEGORIES[category],
                               'date': dates[number - 1], 'places': places[:number], 'riders': riders,
                               'next': following, 'total': len(places),
                               'source': url, 'pdf': pdf})
        except Exception as error:
            print(f'{key}: {error}', file=sys.stderr)
    print(json.dumps(tables, ensure_ascii=False))


def archive_round(archive, event, category, ranking, previous):
    """Keep the published order, including the organiser's tie breaks."""
    race = event[category]
    if race.get('cancelled') or ranking['date'] != race['date']:
        return
    places = {}
    if previous and previous['round'] + 1 == ranking['round']:
        places = {row['name'].casefold(): number for number, row in enumerate(previous['results'], 1)}
    leaders = []
    for number, row in enumerate(ranking['results'][:5], 1):
        old = places.get(row['name'].casefold())
        leaders.append({**row, 'change': old - number if old is not None else None})
    archive[str(race['id'])] = {'round': ranking['round'], 'leaders': leaders}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Check all sources without writing changes')
    parser.add_argument('--competition', choices=COMPETITIONS)
    parser.add_argument('--news', action='store_true', help='Read verified points for editorial articles')
    args = parser.parse_args()
    check = args.check
    today = datetime.now(ZoneInfo('Europe/Brussels')).date().isoformat()
    if args.news:
        return news_sources(today)
    snapshot = json.loads(TARGET.read_text())
    archive = json.loads(ARCHIVE.read_text()) if ARCHIVE.exists() else {}
    calendar = json.loads(CALENDAR.read_text())
    events = calendar['events']
    errors = []
    for key, (prefix, url) in COMPETITIONS.items():
        if args.competition and key != args.competition:
            continue
        if key == 'superprestige' and (check or any(
            e['name'].startswith(prefix) and e['women']['date'] <= today and
            any(not e[category].get('winner') for category in CATEGORIES) for e in events
        )):
            try:
                superprestige_winners(events, snapshot['season'], today)
            except Exception as error:
                errors.append(f'Superprestige uitslagen: {error}')
        dates = sorted(e['women']['date'] for e in events if e['name'].startswith(prefix))
        saved = snapshot['rankings'][key]
        previous = saved.copy()
        expected = sum(date <= today for date in dates)
        if not check and all(expected <= saved[c]['round'] for c in CATEGORIES):
            print(f'{key}: up-to-date through round {saved["women"]["round"]}')
            continue
        if key != 'x2o-trofee':
            try:
                rankings = refresh(key, url, dates, snapshot['season'], saved)
                if rankings['women']['round'] < expected:
                    print(f'{key}: wacht op de officiële stand na manche {expected}')
                for category in CATEGORIES:
                    if saved[category]['round'] < rankings[category]['round'] <= expected:
                        saved[category] = rankings[category]
            except Exception as error:
                errors.append(f'{key}: {error}')
        if key == 'x2o-trofee' and expected and (check or any(saved[c]['round'] < expected for c in CATEGORIES)):
            fixtures = sorted([e for e in events if e['name'].startswith(prefix)], key=lambda e: e['women']['date'])
            try:
                home = download('https://x2otrofee.be/').decode()
                if f'Klassementen {snapshot["season"]}' not in home:
                    raise ValueError('Verkeerd X2O-seizoen')
            except Exception as error:
                print(f'X2O homepage: {error}')
                home = ''
            for category in CATEGORIES:
                if saved[category]['round'] >= expected and not check:
                    continue
                try:
                    ranking = x2o_official(home, url, category, fixtures, expected, saved[category])
                    if saved[category]['round'] < expected:
                        saved[category] = ranking
                    continue
                except Exception as error:
                    print(f'X2O {category}: {error}. Controleer Cyclocross24.')
                try:
                    ranking = cyclocross24_x2o(snapshot['season'], category, fixtures, expected)
                    print(f'Cyclocross24 X2O {category}: manche {expected}, {len(ranking["results"])} renners')
                    if saved[category]['round'] < expected:
                        saved[category] = ranking
                except Exception as error:
                    current = saved[category]
                    race = fixtures[expected - 1][category]
                    archived = archive.get(str(race['id']), {})
                    leaders = [{k: row[k] for k in ('name', 'value')} for row in archived.get('leaders', [])]
                    if (current['round'] == archived.get('round') == expected
                            and current['date'] == race['date'] and race.get('winner')
                            and len(leaders) == 5 and leaders == current['results'][:5]):
                        print(f'::warning::X2O {category}: {error}. Bevestigde stand van manche {expected} behouden.')
                    else:
                        errors.append(f'X2O {category}: {error}')
        if key == 'superprestige' and expected:
            event = next(e for e in events if e['name'].startswith(prefix) and e['women']['date'] == dates[expected - 1])
            for category in CATEGORIES:
                if saved[category]['round'] >= expected and event[category].get('winner'):
                    continue
                try:
                    ranking = cyclocross24_superprestige(snapshot['season'], category, event[category], expected, len(dates))
                    if ranking and saved[category]['round'] < expected:
                        saved[category] = ranking
                except Exception as error:
                    print(f'Cyclocross24 {category}: {error}. Controleer officiële bron.')
        for category in CATEGORIES:
            ranking = saved[category]
            if ranking['round'] > previous[category]['round'] and ranking['date'] <= today:
                event = next(e for e in events if e['name'].startswith(prefix) and e[category]['date'] == ranking['date'])
                archive_round(archive, event, category, ranking, previous[category])
    if not check:
        ARCHIVE.write_text(json.dumps(archive, ensure_ascii=False, indent=2) + '\n')
        CALENDAR.write_text(json.dumps(calendar, ensure_ascii=False, indent=2) + '\n')
        TARGET.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n')
    if errors:
        raise SystemExit('\n'.join(errors))


if __name__ == '__main__':
    main()
