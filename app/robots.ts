import type { MetadataRoute } from 'next';
import { isConfigured, siteUrl } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  // A preview with sample pieces should not be found in search.
  if (!isConfigured) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/account', '/checkout', '/bag', '/order/', '/login', '/api/'] }, sitemap: `${siteUrl}/sitemap.xml` };
}
