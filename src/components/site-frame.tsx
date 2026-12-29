import Link from 'next/link';
import type { ReactNode } from 'react';
import { getArticles } from '@/lib/content';
import SiteHeader from './site-header';
import BackToTop from './back-to-top';

type Articles = Awaited<ReturnType<typeof getArticles>>;

export default async function SiteFrame({ children, articles }: { children: ReactNode; articles?: Articles }) {
  const entries = (articles ?? await getArticles()).map(({ title, slug, category }) => ({ title, slug, category }));
  return (
    <>
      <SiteHeader entries={entries} />
      {children}
      <footer className="footer">
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} Cross Punt</span>
          <div className="footer-links">
            <Link href="/kalender">Kalender</Link>
            <Link href="/about">Over ons</Link>
          </div>
        </div>
      </footer>
      <BackToTop />
    </>
  );
}
