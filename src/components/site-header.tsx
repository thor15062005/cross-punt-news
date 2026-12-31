'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const navigation = [
  { href: '/', label: 'Home' },
  { href: '/articles', label: 'Artikelen' },
  { href: '/transfernieuws', label: 'Transfernieuws' },
  { href: '/voorbeschouwing', label: 'Voorbeschouwing' },
  { href: '/wedstrijdverslagen', label: 'Wedstrijdverslagen' },
  { href: '/renners', label: 'Renners' },
  { href: '/quiz', label: 'Quiz' },
  { href: '/klassementen', label: 'Klassementen' },
  { href: '/kalender', label: 'Kalender' },
  { href: '/about', label: 'Over ons' },
];

type SearchEntry = { slug: string; title: string; category: string };

export default function SiteHeader({ entries }: { entries: SearchEntry[] }) {
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    const outside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        menuButton.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 801px)');
    desktop.addEventListener('change', close);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      desktop.removeEventListener('change', close);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--header-height', `${element.offsetHeight}px`);
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) {
        const top = target.getBoundingClientRect().top;
        if (top >= 0 && top < element.offsetHeight) target.scrollIntoView();
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--header-height');
    };
  }, []);
  const term = query.trim().toLowerCase();
  const matches = term
    ? entries.filter(({ title, category }) => `${title} ${category}`.toLowerCase().includes(term))
    : entries.slice(0, 5);

  return (
    <header ref={header} id="site-header" className="site-header" tabIndex={-1}>
      <div className="container site-header-inner">
        <Link href="/" className="brand" aria-label="Cross Punt home" onClick={() => setMenuOpen(false)}>
          <img src="/brand/cross-punt.webp" alt="Cross Punt" width="1774" height="887" />
        </Link>
        <button ref={menuButton} type="button" className="menu-button" aria-expanded={menuOpen}
          aria-controls="main-nav" onClick={() => setMenuOpen(!menuOpen)}>
          <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> Menu
        </button>
        <nav id="main-nav" className="site-nav" aria-label="Hoofdnavigatie">
          {navigation.map(({ href, label }) => (
            <Link key={href} href={href} onClick={() => setMenuOpen(false)}
              aria-current={pathname === href || (href === '/kalender' && pathname.startsWith('/kalender/')) ? 'page' : undefined}>
              {label}
            </Link>
          ))}
          {process.env.NODE_ENV === 'development' && <Link href="/keystatic" onClick={() => setMenuOpen(false)}>Keystatic</Link>}
        </nav>
        <button className="search-button" type="button" aria-label="Zoeken" onClick={() => {
          setMenuOpen(false);
          setQuery('');
          dialog.current?.showModal();
          input.current?.focus();
        }}>
          <span className="search-icon" aria-hidden="true" />
          <span>Zoeken</span>
        </button>
        <dialog ref={dialog} aria-label="Zoeken op Cross Punt" className="search-dialog">
          <div className="search-heading">
            <label htmlFor="search">Zoeken</label>
            <button type="button" aria-label="Sluiten" onClick={() => dialog.current?.close()}>×</button>
          </div>
          <input ref={input} id="search" type="search" placeholder="Zoek op renner, wedstrijd of titel" value={query} onChange={(event) => setQuery(event.target.value)} />
          <div aria-live="polite">
            {matches.map(({ title, slug, category }) => (
              <Link className="search-result" key={slug} href={`/articles/${slug}`} onClick={() => dialog.current?.close()}>
                <small>{category}</small>{title}
              </Link>
            ))}
            {!matches.length && <p>Geen resultaten gevonden.</p>}
          </div>
        </dialog>
      </div>
    </header>
  );
}
