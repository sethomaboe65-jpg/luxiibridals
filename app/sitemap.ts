import type { MetadataRoute } from 'next';
import { getProducts } from '@/lib/catalogue';
import { isConfigured, siteUrl } from '@/lib/env';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ['', '/shop', '/custom', '/story', '/gallery', '/faq', '/contact'].map((p) => ({ url: `${siteUrl}${p}` }));
  if (!isConfigured) return pages;
  return [...pages, ...(await getProducts()).map((p) => ({ url: `${siteUrl}/shop/${p.slug}`, ...(p.updatedAt && { lastModified: p.updatedAt }) }))];
}
