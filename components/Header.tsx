import Link from 'next/link';
import { BagLink } from '@/components/BagLink';
import { MobileMenu } from '@/components/MobileMenu';

const links = [['/shop', 'Shop'], ['/custom', 'Custom designs'], ['/story', 'Our story'], ['/gallery', 'Gallery'], ['/contact', 'Contact']] as const;

export const Wordmark = () => (
  <Link href="/" className="font-display text-[1.75rem] leading-none font-semibold whitespace-nowrap">Luxii <span className="text-plum italic">Bridals</span></Link>
);

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-ivory">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-white focus:p-3">Skip to content</a>
      <div className="wrap flex min-h-18 items-center justify-between gap-4 py-2">
        <Wordmark />
        <nav aria-label="Main" className="hidden gap-7 md:flex">
          {links.map(([href, label]) => <Link key={href} href={href} className="py-2 underline-offset-8 hover:underline hover:decoration-gold hover:decoration-2">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-2"><BagLink /><MobileMenu links={links} /></div>
      </div>
    </header>
  );
}
