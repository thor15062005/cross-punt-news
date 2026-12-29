'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import RiderPhoto from './rider-photo';
import type { directory as profiles } from '@/lib/rider-profiles';
import { standings, type Category } from '@/lib/standings';
import { belgianTime, categories, compare, isOpen, races, riderKey, riderSlug, type Race } from '@/lib/riders';

type Directory = typeof profiles;
const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const formatDate = (date: string) => dateFormat.format(new Date(date));
const storageKey = 'cross-punt:predictions:v1';

function RiderSelect({ label, options, value, exclude, onChange }: {
  label: string;
  options: string[];
  value: string;
  exclude?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="rider-select">
      {label}
      <select value={value} onChange={event => onChange(event.target.value)}>
        {!value && <option value="">Kies een renner</option>}
        {options.map(name => (
          <option key={name} disabled={name === exclude}>{name}</option>
        ))}
      </select>
    </label>
  );
}

function Comparison({ category, directory, selected }: { category: Category; directory: Directory; selected?: string }) {
  const names = directory.filter(rider => rider.category === category).map(rider => rider.name);
  const leaders = standings[0][category].results.map(row =>
    directory.find(rider => rider.slug === riderSlug(row.name))?.name ?? row.name
  );
  const [first, setFirst] = useState(selected ?? leaders[0]);
  const [second, setSecond] = useState(() => leaders.find(name => name !== first) ?? '');
  return (
    <>
      <div className="rider-pair">
        <div>
          <RiderSelect label="Eerste renner" options={names} value={first} exclude={second} onChange={setFirst} />
          <Link className="rider-link" href={`/renners/${riderSlug(first)}`}>Profiel van {first} →</Link>
        </div>
        <div>
          <RiderSelect label="Tweede renner" options={names} value={second} exclude={first} onChange={setSecond} />
          <Link className="rider-link" href={`/renners/${riderSlug(second)}`}>Profiel van {second} →</Link>
        </div>
      </div>
      <div className="comparison-grid" aria-live="polite">
        {standings.map(series => {
          const ranking = series[category];
          const values = compare(ranking, series.timed, first, second);
          return (
            <article key={series.id} className="comparison-card">
              <h3>{series.title}</h3>
              <p className="standings-round">Manche {ranking.round} · {formatDate(ranking.date)}</p>
              <dl>
                <div><dt>{first}</dt><dd>{values.first}</dd></div>
                <div><dt>{second}</dt><dd>{values.second}</dd></div>
              </dl>
              <p className="comparison-gap">{values.difference}</p>
            </article>
          );
        })}
      </div>
    </>
  );
}

type Picks = Record<string, string>;

function Prediction({ race, category, now, saved, save, detail }: {
  race: Race[Category];
  category: Category;
  now: string;
  saved?: string;
  save: (name: string) => void;
  detail: boolean;
}) {
  const [choice, setChoice] = useState('');
  const eligible = race.starters.find(name => saved && riderKey(name) === riderKey(saved));
  const selected = race.starters.includes(choice) ? choice : eligible || '';
  const open = isOpen(race, now);
  const correct = saved && race.winner && riderKey(saved) === riderKey(race.winner);
  return (
    <section className="prediction-card">
      <h3>{categories[category]}</h3>
      <p className="standings-round">
        {formatDate(race.date)}
        {race.cancelled ? ' · Afgelast' : race.time !== '00:00' ? ` · Start om ${race.time} uur` :
          !race.winner && now.slice(0, 10) <= race.date ? ' · Startuur nog onbekend' : ''}
      </p>
      {open && race.starters.length > 0 && (
        <div className="prediction-form">
          <RiderSelect label="Jouw winnaar" options={race.starters} value={selected} onChange={setChoice} />
          <button type="button" disabled={!selected || selected === eligible} onClick={() => save(selected)}>
            {saved ? 'Wijzig voorspelling' : 'Bewaar voorspelling'}
          </button>
          {!detail && <a className="ranking-source" href={race.source}>Deelnemerslijst · {race.starters.length} renners</a>}
        </div>
      )}
      {open && !race.starters.length && <p className="prediction-status">De voorspelling opent zodra de deelnemerslijst beschikbaar is.</p>}
      {!open && !race.cancelled && !race.winner && race.time === '00:00' && now.slice(0, 10) <= race.date &&
        <p className="prediction-status">Voorspellen kan zodra het startuur en de deelnemerslijst bekend zijn.</p>}
      <div aria-live="polite" className="prediction-status">
        {saved && <p>Jouw voorspelling <strong>{saved}</strong>{open && eligible && ' · Bewaard'}</p>}
        {open && saved && !eligible && race.starters.length > 0 && (
          <p>Je eerdere keuze staat niet op de deelnemerslijst. Kies een andere renner.</p>
        )}
        {race.winner ? (
          <p>Winnaar <strong>{race.winner}</strong>{saved && (correct ? ' · Juist voorspeld!' : ' · Verkeerd voorspeld')}</p>
        ) : !open && !race.cancelled && (race.time !== '00:00' || now.slice(0, 10) > race.date) && <p>Wachten op de uitslag.</p>}
      </div>
      {detail && !race.cancelled && (
        <div className="race-entry-links">
          {race.starters.length > 0 && (
            <details>
              <summary>Deelnemers ({race.starters.length})</summary>
              <ul>{race.starters.map(name => <li key={name}>{name}</li>)}</ul>
              <a href={race.source}>Bron deelnemerslijst</a>
            </details>
          )}
          <a href={`https://cyclocross24.com/nl/race/${race.id}/`}>
            {race.winner ? 'Volledige uitslag' : 'Wedstrijdinfo en deelnemers'} op Cyclocross24 ↗
          </a>
        </div>
      )}
    </section>
  );
}

function RiderDirectory({ directory }: { directory: Directory }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [alphabetical, setAlphabetical] = useState(false);
  const [limit, setLimit] = useState(12);
  const filter = riderKey(query);
  const matches = directory.filter(rider =>
    (category === 'all' || category === rider.category) && riderKey(rider.name).includes(filter)
  );
  if (!alphabetical && !filter) {
    matches.sort((a, b) => b.wins - a.wins || b.podiums - a.podiums || b.count - a.count);
  }
  const featured = directory.find(rider => rider.slug === 'lucinda-brand');
  return (
    <section className="rider-directory">
      <header className="rider-banner">
        <div className="rider-banner-text">
          <h1>Renners</h1>
          <label className="rider-select">
            <span className="visually-hidden">Zoek een renner of renster</span>
            <input type="search" value={query} placeholder="Zoek op naam" onChange={event => {
              setQuery(event.target.value);
              setLimit(12);
            }} />
          </label>
          <nav aria-label="Renners">
            <a href="#vergelijken">Vergelijken ↓</a>
            <a href="#voorspellen">Voorspellen ↓</a>
          </nav>
        </div>
        {featured && <Link className="rider-banner-photo" href={`/renners/${featured.slug}`}>
          <RiderPhoto rider={featured} large />
          <span>{featured.name} →</span>
        </Link>}
      </header>
      <div className="directory-controls">
        <div className="rider-switch" role="group" aria-label="Profielen filteren">
          {(['all', 'women', 'men'] as const).map(key => (
            <button key={key} type="button" aria-pressed={category === key} onClick={() => {
              setCategory(key);
              setLimit(12);
            }}>{key === 'all' ? 'Alle' : categories[key]}</button>
          ))}
        </div>
        <p role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? 'profiel' : 'profielen'}` : 'Geen renners gevonden'}</p>
        {!filter && <select aria-label="Sorteer profielen" value={alphabetical ? 'name' : 'wins'} onChange={event => {
          setAlphabetical(event.target.value === 'name');
          setLimit(12);
        }}>
          <option value="wins">Meeste zeges</option>
          <option value="name">Naam A–Z</option>
        </select>}
      </div>
      <div className="rider-list">
        {matches.slice(0, limit).map(rider => (
          <Link key={rider.slug} prefetch={false} href={`/renners/${rider.slug}`}>
            <div className="rider-thumbnail"><RiderPhoto rider={rider} /></div>
            <div>
              <strong>{rider.name}</strong>
              <p>
                {categories[rider.category]}
                {rider.wins > 0 && ` · ${rider.wins} ${rider.wins === 1 ? 'zege' : 'zeges'}`}
                {!rider.wins && rider.count > 0 && ` · ${rider.count} ${rider.count === 1 ? 'uitslag' : 'uitslagen'}`}
              </p>
            </div>
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
      {matches.length > limit && <button type="button" className="rider-more" onClick={() => setLimit(limit + 24)}>
        Meer renners
      </button>}
    </section>
  );
}

export default function RiderTools({ initialTime, directory, selected }: {
  initialTime: string;
  directory: Directory;
  selected?: Directory[number];
}) {
  const [category, setCategory] = useState<Category>(selected?.category ?? 'women');
  return (
    <>
      <RiderDirectory directory={directory} />
      <div className="section-header" id="vergelijken"><h2>Renners vergelijken</h2></div>
      <div className="rider-switch" role="group" aria-label="Categorie">
        {(['women', 'men'] as const).map(key => (
          <button key={key} type="button" aria-pressed={category === key} onClick={() => setCategory(key)}>
            {categories[key]}
          </button>
        ))}
      </div>
      <Comparison key={category} category={category} directory={directory} selected={selected?.category === category ? selected.name : undefined} />
      <RacePredictions initialTime={initialTime} />
    </>
  );
}

export function RacePredictions({ initialTime, event }: { initialTime: string; event?: Race }) {
  const [now, setNow] = useState(initialTime);
  const [selectedRace, setRace] = useState(() => event ?? races.find(item =>
    isOpen(item.women, initialTime) || isOpen(item.men, initialTime)
  ) ?? races.at(-1)!);
  const race = event ?? selectedRace;
  const [picks, setPicks] = useState<Picks>({});
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
      if (stored && typeof stored === 'object') {
        const valid: Picks = {};
        for (const [id, value] of Object.entries(stored)) {
          if (typeof value === 'string') valid[id] = value;
        }
        setPicks(valid);
      }
    } catch {
      setError('Je browser kan de voorspellingen niet laden.');
    }
    const timer = setInterval(() => setNow(belgianTime(new Date())), 1000);
    return () => clearInterval(timer);
  }, []);

  function save(entry: Race[Category], name: string) {
    const current = belgianTime(new Date());
    setNow(current);
    if (!isOpen(entry, current) || !entry.starters.includes(name)) return;
    try {
      const updated = { ...picks, [entry.id]: name };
      localStorage.setItem(storageKey, JSON.stringify(updated));
      setPicks(updated);
      setError('');
    } catch {
      setError('Je browser kon de voorspelling niet bewaren.');
    }
  }

  return (
    <section id="voorspellen" className={event ? 'race-entries' : 'reports'}>
      {!event && (
        <>
          <div className="section-header"><h2>Voorspel de winnaars</h2></div>
          <p className="calendar-info">Je voorspellingen blijven in deze browser. Alle tijden zijn Belgisch.</p>
          <p className="calendar-info">Je kunt alleen renners op de deelnemerslijst van deze cross kiezen. Reserves zijn uitgesloten.</p>
          <label className="rider-select race-choice">
            Wedstrijd
            <select value={race.women.id} onChange={event => {
              const selected = races.find(item => item.women.id === Number(event.target.value));
              if (selected) setRace(selected);
            }}>
              {races.map(item => (
                <option key={item.women.id} value={item.women.id}>{formatDate(item.women.date)} · {item.name}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="rider-pair">
        {(['women', 'men'] as const).map(key => (
          <Prediction key={race[key].id} race={race[key]} category={key} now={now} detail={!!event}
            saved={picks[race[key].id]} save={name => save(race[key], name)} />
        ))}
      </div>
    </section>
  );
}
