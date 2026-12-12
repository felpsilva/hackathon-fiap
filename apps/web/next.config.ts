import type { NextConfig } from 'next';
import path from 'node:path';

/**
 * O navegador fala só com o Next: /api/* é repassado à API NestJS. Assim o
 * cookie de sessão (httpOnly, SameSite=Strict) fica na mesma origem do site.
 */
const API_URL = (process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '');

const nextConfig: NextConfig = {
  output: 'standalone',
  // Monorepo: o rastreamento de arquivos parte da raiz do repositório.
  outputFileTracingRoot: path.join(__dirname, '../../'),
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
