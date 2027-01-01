import Link from 'next/link';
import SiteFrame from '@/components/site-frame';
import { ArticleImage } from '@/components/article-card';
import RaceVideo from '@/components/race-video';
import type { Metadata } from 'next';
import Markdoc from '@markdoc/markdoc';
import React from 'react';
import { articleSection, getArticles, getArticleBySlug } from '@/lib/content';
import { linkArticleRiders } from '@/lib/article-riders';
import { calendarRaces } from '@/lib/riders';
import { reportSlug } from '@/lib/race-pages';
import videos from '../../../../content/race-videos.json';

const raceVideos: Record<string, { id: string; channel: string; clip?: boolean }> = videos;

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
  const linked = linkArticleRiders(article.title, Markdoc.transform(node));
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
            <Link className="eyebrow" href={articleSection(article.category)}>
              {article.category}
            </Link>
            <h1>{Markdoc.renderers.react(linked.title, React)}</h1>
            <div className="meta">
              <span>{article.author}</span>
              <span>{article.publishedAt}</span>
              <span>{article.readTime} min</span>
            </div>
          </div>

          {article.hero && <div className="article-hero"><ArticleImage article={article} priority /></div>}

          {Markdoc.renderers.react(linked.body, React)}
          {video && (
            <RaceVideo {...video} heading={video.clip ? 'Fragment uit de wedstrijd' : 'Wedstrijdbeelden'}
              title={`Wedstrijdbeelden van ${event.name} bij de ${category === 'women' ? 'vrouwen' : 'mannen'}`} />
          )}
          {event && <Link className="primary-action" href={`/kalender/${event.women.id}`}>Bekijk de wedstrijdpagina →</Link>}
        </article>
      </main>

    </SiteFrame>
  );
}
