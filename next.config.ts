import type { NextConfig } from 'next';

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: __dirname },
  images: {
    // Only our own storage. A wildcard here would let anyone resize images at our cost.
    remotePatterns: supabase
      ? [{ protocol: supabase.protocol.replace(':', '') as 'http' | 'https', hostname: supabase.hostname, port: supabase.port, pathname: '/storage/v1/object/public/media/**' }]
      : [],
    ...(supabase?.hostname === '127.0.0.1' ? { dangerouslyAllowLocalIP: true } : {}),
  },
  // Hosts such as Vercel refuse request bodies above 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: '4.4mb' } },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    }, {
      // Order links are private: keep them out of search and referrers.
      source: '/order/:path*',
      headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Robots-Tag', value: 'noindex' }],
    }];
  },
};
export default nextConfig;
