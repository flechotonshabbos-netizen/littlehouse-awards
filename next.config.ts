import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // A música da apresentação é lida do disco pela rota protegida.
  outputFileTracingIncludes: { '/awards/resultados/musica': ['./media/*.mp3'] },
  experimental: { serverActions: { bodySizeLimit: '32kb' } },
  async headers() {
    return [
      {
        source: '/awards/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0' }],
      },
    ];
  },
};

export default config;
