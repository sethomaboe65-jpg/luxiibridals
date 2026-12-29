import type { Metadata } from 'next';
import Link from 'next/link';
import { getSettings } from '@/lib/catalogue';
import { whatsappLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'Contact', alternates: { canonical: '/contact' } };
export default async function Contact() {
  const { contact } = await getSettings();
  return (
    <div className="wrap section !pt-12"><h1>Contact</h1>
      <p className="lead mt-5">WhatsApp is the quickest way to reach us. For a custom piece, the <Link className="link" href="/custom">design form</Link> lets you add pictures.</p>
      <dl className="mt-10 grid max-w-2xl gap-y-5 sm:grid-cols-[10rem_1fr] [&_dt]:font-semibold">
        <dt>WhatsApp</dt><dd><a className="btn" href={whatsappLink(contact.whatsapp, 'Hello Luxii Bridals, ')} target="_blank" rel="noreferrer">Message {contact.whatsapp}</a></dd>
        {contact.phone && <><dt>Phone</dt><dd><a className="link" href={`tel:${contact.phone.replace(/\s/g, '')}`}>{contact.phone}</a></dd></>}
        {contact.email && <><dt>Email</dt><dd><a className="link" href={`mailto:${contact.email}`}>{contact.email}</a></dd></>}
        {contact.instagram && <><dt>Instagram</dt><dd><a className="link" href={contact.instagram} target="_blank" rel="noreferrer">@{contact.instagram.replace(/\/$/, '').split('/').pop()}</a></dd></>}
        {contact.address && <><dt>Address</dt><dd className="prose-text">{contact.address}</dd></>}
      </dl>
    </div>
  );
}
