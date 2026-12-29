import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  // Keystatic reads the article files at request time on these pages.
  outputFileTracingIncludes: {
    '/': ['./content/articles/*.mdoc'],
    '/voorbeschouwing': ['./content/articles/*.mdoc'],
    '/quiz': ['./content/articles/*.mdoc'],
    '/renners': ['./content/articles/*.mdoc'],
    '/renners/*': ['./content/articles/*.mdoc'],
    '/kalender/*': ['./content/articles/*.mdoc'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com'
      }
    ]
  }
};

export default nextConfig;
