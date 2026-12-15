import type { NextConfig } from 'next';
// Report-only first: the existing static render and motion engine use inline
// scripts/styles. Enforce only after browser and consent-path verification.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://www.google-analytics.com https://*.google-analytics.com https://www.googletagmanager.com https://www.facebook.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://www.facebook.com https://connect.facebook.net",
  "media-src 'self' blob:",
  "frame-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self' mailto:"
].join('; ');
const nextConfig: NextConfig = {
  output: 'standalone',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  async redirects() {
    return [
      { source: '/', has: [{type:'host',value:'www\\.showset\\.co\\.za'}], destination: 'https://showset.co.za/', permanent: true },
      { source: '/:path+/', has: [{type:'host',value:'www\\.showset\\.co\\.za'}], destination: 'https://showset.co.za/:path+/', permanent: true },
      { source: '/work/behind-every-moment', destination: '/work/provault/', permanent: true },
      { source: '/work/atmosphere-is-everything', destination: '/work/the-amaze-ball/', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // Enforce the already verified document restrictions; retain the full
        // resource policy in report-only mode until live vendor traffic is verified.
        { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self' mailto:" },
        { key: 'Content-Security-Policy-Report-Only', value: csp },
        { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ] },
      ...['showset\\.co\\.za','www\\.showset\\.co\\.za'].map(value=>({ source: '/:path*', has: [{ type: 'host' as const, value }],
        headers: [{key:'Strict-Transport-Security',value:'max-age=86400'}] })),
      ...['/media/:path*','/fonts/:path*','/brand/:path*','/concept-12/:path*'].map(source=>({source,headers:[{key:'Cache-Control',value:'public, max-age=604800, stale-while-revalidate=86400'}]})),
      // Only byte-addressed build derivatives are immutable. Editable originals retain the existing weekly policy.
      { source: '/media/optimized/v3/:path*', headers: [{key:'Cache-Control',value:'public, max-age=31536000, immutable'}] },
      { source: '/:path*', has: [{ type: 'host', value: '.*\\.up\\.railway\\.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};
export default nextConfig;
