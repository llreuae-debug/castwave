import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  transpilePackages: ['@castwave/db', '@castwave/shared'],
  ...(process.env.VERCEL
    ? { outputFileTracingRoot: path.resolve(__dirname, '../..') }
    : {}),
  webpack(config) {
    config.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.mjs': ['.mts', '.mjs'],
    };
    return config;
  },
};

export default nextConfig;
