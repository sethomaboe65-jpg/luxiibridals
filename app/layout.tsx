import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/dm-sans/wght.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import './globals.css';
import { siteUrl } from '@/lib/env';

const description = 'Handmade bridal hand fans, fascinators, hatinators, tiaras and floral craft from Ghana.';
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Luxii Bridals: handmade bridal accessories', template: '%s | Luxii Bridals' },
  description,
  openGraph: { siteName: 'Luxii Bridals', type: 'website', locale: 'en_GH', description },
};
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-scroll-behavior="smooth"><body><noscript><style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style></noscript>{children}</body></html>;
}
