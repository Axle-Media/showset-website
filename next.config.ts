import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  output: 'standalone',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/work/behind-every-moment', destination: '/work/provault/', permanent: true },
      { source: '/work/atmosphere-is-everything', destination: '/work/the-amaze-ball/', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ] },
      ...['/media/:path*','/fonts/:path*','/brand/:path*','/concept-12/:path*'].map(source=>({source,headers:[{key:'Cache-Control',value:'public, max-age=604800, stale-while-revalidate=86400'}]})),
      { source: '/:path*', has: [{ type: 'host', value: '.*\\.up\\.railway\\.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};
export default nextConfig;
