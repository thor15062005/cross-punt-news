"""Read elite results from the organiser, Belgian Cycling or UCI timekeeper."""
import json
import re
import subprocess
import sys
from datetime import datetime
from email.utils import parsedate_to_datetime
from html import unescape
from io import BytesIO
from zoneinfo import ZoneInfo

from pypdf import PdfReader

BK = 'https://www.belgiancycling.be/disciplines/veldrijden/belgische-kampioenschappen/bk-veldrijden-elite-u23-juniors-u17'
WK = 'https://www.uci.org/competition-hub/2027-uci-cyclo-cross-world-championships/5VLL2BRMbgM6HA3KRXUSyL'
LILLE = 'https://www.krawatencross.be/sportief/uitslagen'
X2O = {'Baal': 'gpsvennys.be', 'Brussels': 'universitiescyclocross.be', 'Loenhout': 'azencross.be'}
# The GP Sven Nys published both reports before updating its news index.
BAAL_REPORTS = {
    18717: 'https://gpsvennys.be/lucinda-brand-viert-100e-veldritzege-in-baal/',
    18716: 'https://gpsvennys.be/mathieu-van-der-poel-heerst-in-modderig-baal/',
}
# The 2027 Brussels pages already carried the 2026 podium before the race.
BRUSSELS_2026 = {'mannen': ['1:04:14', '1:04:55', '1:05:27'],
                 'vrouwen': ['46:58', '47:20', '47:30']}
MONTHS = 'januari februari maart april mei juni juli augustus september oktober november december'.split()
BRUSSELS = ZoneInfo('Europe/Brussels')


def download(url):
    data = subprocess.check_output(['curl', '-fsS', '--max-time', '20', '--http1.1', '-i', url])
    header, body = data.split(b'\r\n\r\n', 1)
    if header.startswith(b'HTTP/1.1 200 Connection established'):
        header, body = body.split(b'\r\n\r\n', 1)
    return header.decode('latin1'), body


def pdf(url):
    headers, data = download(url)
    stamp = re.search(r'^last-modified: (.+?)\r?$', headers, re.I | re.M)
    if not stamp or not data.startswith(b'%PDF-'):
        raise ValueError('Geen gedateerd uitslagbestand')
    return PdfReader(BytesIO(data)), parsedate_to_datetime(stamp[1])


def rider(raw):
    words = raw.split()
    index = next(i for i, word in enumerate(words) if not word.isupper())
    family = [word.lower() if word in ('VAN', 'DER', 'DE', 'DEN', 'VON') else word.title()
              for word in words[:index]]
    return ' '.join(words[index:] + family)


def seconds(value):
    parts = value.split(':')
    if len(parts) not in (2, 3) or not re.fullmatch(r'(?:\d:)?\d{1,2}:[0-5]\d', value):
        raise ValueError('Ongeldige tijd')
    return sum(int(part) * 60 ** i for i, part in enumerate(reversed(parts)))


def podium(rows):
    if len(rows) != 3 or len({name for name, _ in rows}) != 3:
        raise ValueError('Onvolledig podium')
    times = [seconds(value) for _, value in rows]
    if not 1200 <= times[0] <= 7200 or times != sorted(times):
        raise ValueError('Ongeldige finishtijden')
    return [{'name': name, 'time': time} for name, time in rows]


def x2o_table(html, date, category):
    stamp = f'{date.day} {MONTHS[date.month - 1]} {date.year}'
    if f'>{stamp}<' not in html or f'>Uitslagen - Elite {category.title()}<' not in html:
        return None
    table = html.split("class='standing uitslagen'>", 1)[1].split('</table>', 1)[0]
    rows = []
    for row in table.split('<tr>')[1:4]:
        rank = re.search(r'class="standing-row-pos">(\d+)</td>', row)
        if not rank or int(rank[1]) != len(rows) + 1:
            return None
        name, time = re.findall(r'<h5>([^<]+)</h5>', row)
        rows.append((rider(unescape(name)), time))
    return podium(rows)


def belgian_pdf(document, date, category, place):
    label = 'Elite Women' if category == 'vrouwen' else 'Elite Men'
    for page in document.pages:
        text = page.extract_text()
        if not text.startswith(label + '\n') or 'Uitslag - Resultat\n' not in text:
            continue
        if f'{date:%d/%m/%Y} - {place}' not in text or 'Kampioenschap van België Veldrijden' not in text:
            continue
        rows = []
        for line in text.splitlines():
            match = re.match(r'^([123]) (.+?) (\d:\d\d:\d\d)\d{3} \d{3} \d{3} \d{2}', line)
            if not match:
                continue
            rank, raw, time = match.groups()
            if int(rank) != len(rows) + 1:
                return None
            name = re.match(r'((?:[A-ZÀ-ÖØ-Þ’\'-]+ )+[^ ]+)', raw)[1]
            rows.append((rider(name), time))
        return podium(rows)
    return None


def lille_pdf(document, date, category):
    text = document.pages[0].extract_text()
    label = 'WOMEN' if category == 'vrouwen' else 'MEN ELITE'
    if not text.startswith(f'{date:%d/%m/%Y} ') or 'UITSLAG / RESULTAT' not in text:
        return None
    if 'TROFEE LILLE' not in text or f'Reeks 1 {label} ' not in text:
        return None
    rows = []
    for line in text.splitlines():
        match = re.match(r'^([123]) \d+ (.*?) [A-Z]{3}\d{8} .* (\d)h(\d\d)´(\d\d)\.\d"', line)
        if not match:
            continue
        rank, name, hour, minute, second = match.groups()
        if int(rank) != len(rows) + 1:
            return None
        rows.append((rider(name), f'{hour}:{minute}:{second}'))
    return podium(rows)


def world_pdf(document, date, category):
    label = 'Women Elite' if category == 'vrouwen' else 'Men Elite'
    stamp = f'{date.day} {date:%b %Y}'.upper()
    for page in document.pages:
        text = page.extract_text()
        lines = text.splitlines()
        if len(lines) < 3 or stamp not in lines[0] or 'CYCLO-CROSS' not in lines[0]:
            continue
        if label not in lines[1] or 'Individual Results' not in lines[2] or 'Page 1/' not in text:
            continue
        rows = []
        for rank in range(1, 4):
            match = re.search(rf'^{rank}\. \d+ (.+)\n[^\n]+\n\d{{4}} ([\d:]+)', text, re.M)
            if not match:
                return None
            name, time = (re.fullmatch(r'(.+?)\1{3}', value)[1] for value in match.groups())
            rows.append((rider(name.lstrip('* ')), time))
        return podium(rows)
    return None


def world_link(page, category, event='20270129_cro'):
    code = 'WE' if category == 'vrouwen' else 'ME'
    folders = [item for root in page['Childs'] for item in root['Childs'] if item['Name'] == code]
    links = [item['Link'] for folder in folders for group in folder['Childs']
             for item in group['Childs'] if item['Name'] == 'Individual Results']
    if len(links) != 1 or not re.fullmatch(
            rf'https://chronorace\.blob\.core\.windows\.net/webresources/{event}/[^/]+\.pdf', links[0]):
        return None
    return links[0]


def x2o_report(race, date, category):
    """Use a dated organiser report to confirm the podium and Cyclocross24 for the times."""
    race_id = race.get('id')
    if not race_id:
        return None
    url = f'https://cyclocross24.com/nl/race/{race_id}/'
    page = download(url)[1].decode()
    title = page.split('</title>', 1)[0]
    if f'X2O Trofee {race["place"]}' not in title or f'{date.year} - Elite {category.title()}' not in title:
        return None
    rows = []
    for block in page.split("r1_result' data-rider=")[1:4]:
        row = block.split('</tr>', 1)[0]
        if not re.search(r"class='res_position\s*'>" + str(len(rows) + 1) + '<', row):
            return None
        name = rider(unescape(re.search(r"class='rurl'>([^<]+)", row)[1]))
        value = seconds(re.search(r"class='res_time\s*'>([^<]+)", row)[1])
        if rows:
            value += seconds(rows[0][1])
        minutes, sec = divmod(value, 60)
        time = f'{minutes // 60}:{minutes % 60:02}:{sec:02}' if minutes >= 60 else f'{minutes}:{sec:02}'
        rows.append((name, time))
    result = podium(rows)
    if race_id in BAAL_REPORTS:
        links = [BAAL_REPORTS[race_id]]
    else:
        origin = f'https://{X2O[race["place"]]}/'
        index = download(origin + 'nieuws/')[1].decode()
        surname = rows[0][0].split()[-1].lower()
        links = list(dict.fromkeys(re.findall(r'href="(' + re.escape(origin) + r'[^"]+)"', index)))
        links = [link for link in links if surname in link.lower() and race['place'].lower() in link.lower()]
    for link in links[:3]:
        article = download(link)[1].decode()
        published = re.search(r'article:published_time" content="([^"]+)"', article)
        if not published:
            continue
        stamp = datetime.fromisoformat(published[1]).astimezone(BRUSSELS)
        if stamp.date() != date.date() or stamp > datetime.now(BRUSSELS):
            continue
        body = ' '.join(re.findall(r'<p(?:\s[^>]*)?>(.*?)</p>', article, re.S))
        body = ' '.join(unescape(re.sub(r'<[^>]+>', ' ', body)).lower().split())
        surnames = {name.split()[-1].lower() for name, _ in rows}
        if (rows[0][0].lower() in body and surnames.issubset(re.findall(r'\w+', body))
                and re.search(r'\b(?:won|zege|overwinning|winst|winnaar|winnares|podiumplaats)\b', body)):
            return result, url, link, stamp
    return None


def read_result(race):
    date = datetime.fromisoformat(race['date'])
    category = race['category']
    name = race['name'].split(' - ')[0]
    place = race['place']
    if name.startswith('X2O Trofee ') and place in X2O:
        source = f'https://{X2O[place]}/uitslagen-elite-{category}/'
        _, body = download(source)
        rows = x2o_table(body.decode(), date, category)
        if not rows:
            return x2o_report(race, date, category)
        if place == 'Brussels' and rows and [row['time'] for row in rows] == BRUSSELS_2026[category]:
            return None
        # The organiser's result tables have no file timestamp. Use the actual observation.
        return rows, source, source, datetime.now(BRUSSELS)
    if name == 'X2O Trofee Lille':
        source = LILLE
        html = download(source)[1].decode()
        links = re.findall(r'href="(https://cdn\.prod\.website-files\.com/[^"]+\.pdf)"', html)
        for url in links[:4]:
            document, stamp = pdf(url)
            rows = lille_pdf(document, date, category)
            if rows:
                return rows, url, source, stamp
    if name == 'Belgisch Kampioenschap Bilzen':
        label = 'zaterdag' if category == 'vrouwen' else 'zondag'
        try:
            html = download(BK)[1].decode()
            link = re.search(r'href="(https://www\.belgiancycling\.be/app/uploads/results/\d+/\d+-U\.pdf)"'
                             rf'[^>]*>\s*<span>Resultaten {label}</span>', html, re.I)
            if not link:
                return None
            url = link[1]
        except subprocess.CalledProcessError:
            # The federation already links these two day sheets on the Bilzen page.
            number = '20260010' if category == 'vrouwen' else '20260009'
            url = f'https://www.belgiancycling.be/app/uploads/results/2026/{number}-U.pdf'
        document, stamp = pdf(url)
        return belgian_pdf(document, date, category, place), url, BK, stamp
    if name == 'UCI Wereldkampioenschap Oostende':
        try:
            page = json.loads(download('https://prod.chronorace.be/api/results/uci/dh/cms/20270129_cro')[1])
        except (subprocess.CalledProcessError, json.JSONDecodeError):
            page = None
        url = None
        if page and re.search(r'\b(?:Oostende|Ostend)\b', page['DisplayName'], re.I):
            url = world_link(page, category)
        if not url:
            # UCI also publishes the official results book on the championship hub.
            html = download(WK)[1].decode()
            book = re.search(r'//assets\.ctfassets\.net/761l7gh5x5an/[^"\\ ]*(?:result[_ -]?book|results[_ -]?book)\.pdf',
                             html, re.I)
            if book:
                url = 'https:' + book[0]
        if url:
            document, stamp = pdf(url)
            return world_pdf(document, date, category), url, WK, stamp
    return None


if __name__ == '__main__':
    result = read_result(json.loads(sys.argv[1]))
    if result and result[0]:
        rows, url, source, stamp = result
        print(json.dumps({'podium': rows, 'pdf': url, 'source': source, 'timestamp': int(stamp.timestamp() * 1000)}))
    else:
        print('null')
