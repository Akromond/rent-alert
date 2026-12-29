import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@rent-alert/shared'],
  poweredByHeader: false,
  images: { unoptimized: true },
};

export default config;
