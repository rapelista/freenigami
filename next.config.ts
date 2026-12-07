import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'storage.shngm.id',
      },
      {
        protocol: 'https',
        hostname: 'cdn.shinigami.gg',
      },
      {
        protocol: 'https',
        hostname: 'media.mikonime.stream',
      },
      {
        protocol: 'https',
        hostname: 'thumbnail.komiku.org',
      },
      {
        protocol: 'https',
        hostname: 'img.komiku.org',
      },
    ],
    unoptimized: true,
  },
};

export default nextConfig;
