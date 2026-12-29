import Link from 'next/link';
import { Wordmark } from '@/components/Header';
import { policyNames, type Settings } from '@/lib/settings';
import { whatsappLink } from '@/lib/whatsapp';

export function Footer({ contact }: { contact: Settings['contact'] }) {
  return (
    <footer className="mt-auto border-t border-line bg-white">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div><Wordmark /><p className="mt-3 max-w-[34ch] text-quiet">Bridal accessories and floral craft, handmade in Ghana.</p></div>
        <nav aria-label="Shop"><h2 className="font-sans text-base">Shop</h2><ul className="mt-2">
          <li><Link className="inline-block py-1.5 hover:underline" href="/shop">All pieces</Link></li>
          <li><Link className="inline-block py-1.5 hover:underline" href="/custom">Custom designs</Link></li>
          <li><Link className="inline-block py-1.5 hover:underline" href="/account">Your orders</Link></li>
        </ul></nav>
        <nav aria-label="Help"><h2 className="font-sans text-base">Help</h2><ul className="mt-2">
          <li><Link className="inline-block py-1.5 hover:underline" href="/faq">Questions</Link></li>
          {Object.entries(policyNames).map(([slug, name]) => <li key={slug}><Link className="inline-block py-1.5 hover:underline" href={`/policies/${slug}`}>{name}</Link></li>)}
        </ul></nav>
        <div><h2 className="font-sans text-base">Talk to us</h2><ul className="mt-2">
          <li><a className="inline-block py-1.5 hover:underline" href={whatsappLink(contact.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a></li>
          {contact.instagram && <li><a className="inline-block py-1.5 hover:underline" href={contact.instagram} target="_blank" rel="noreferrer">Instagram</a></li>}
          {contact.email && <li><a className="inline-block py-1.5 hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a></li>}
        </ul></div>
      </div>
      <p className="wrap pb-8 text-sm text-quiet">© {new Date().getFullYear()} Luxii Bridals</p>
    </footer>
  );
}
