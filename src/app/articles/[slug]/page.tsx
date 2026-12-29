import Link from 'next/link';
import SiteFrame from '@/components/site-frame';
import { ArticleImage } from '@/components/article-card';
import type { Metadata } from 'next';
import Markdoc from '@markdoc/markdoc';
import React from 'react';
import { getArticles, getArticleBySlug } from '@/lib/content';
import { calendarRaces } from '@/lib/riders';
import { reportSlug } from '@/lib/race-pages';
import videos from '../../../../content/race-videos.json';

const raceVideos: Record<string, { id: string; channel: string }> = videos;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getArticles()).map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: 'Artikel niet gevonden'
    };
  }

  return {
    title: `${article.title} | Cross Punt`,
    description: article.excerpt
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return (
      <main className="page-shell">
        <div className="container">
          <h1>Artikel niet gevonden</h1>
          <Link href="/articles" className="primary-action">Terug naar artikelen</Link>
        </div>
      </main>
    );
  }

  const { node } = await article.content();
  const event = article.category === 'Wedstrijdverslagen' && calendarRaces.find(race =>
    reportSlug(race, 'women') === slug || reportSlug(race, 'men') === slug
  );
  const category = event && reportSlug(event, 'women') === slug ? 'women' : 'men';
  const video = event && raceVideos[event[category].id];

  return (
    <SiteFrame>
      <main className="article-page">
        <article className="container article-content">
          <div className="article-header">
            <Link className="eyebrow" href={article.category === 'Wedstrijdverslagen' ? '/wedstrijdverslagen' : '/articles'}>
              {article.category}
            </Link>
            <h1>{article.title}</h1>
            <div className="meta">
              <span>{article.author}</span>
              <span>{article.publishedAt}</span>
              <span>{article.readTime} min</span>
            </div>
          </div>

          {article.hero && <div className="article-hero"><ArticleImage article={article} priority /></div>}

          {Markdoc.renderers.react(Markdoc.transform(node), React)}
          {video && /^[\w-]{11}$/.test(video.id) && (
            <section className="race-video">
              <h2>Wedstrijdbeelden</h2>
              <iframe
                title={`Wedstrijdbeelden van ${event.name} bij de ${category === 'women' ? 'vrouwen' : 'mannen'}`}
                src={`https://www.youtube-nocookie.com/embed/${video.id}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
              <p>{video.channel} · <a href={`https://www.youtube.com/watch?v=${video.id}`}>Bekijk op YouTube</a></p>
            </section>
          )}
          {event && <Link className="primary-action" href={`/kalender/${event.women.id}`}>Bekijk de wedstrijdpagina →</Link>}
        </article>
      </main>

    </SiteFrame>
  );
}
