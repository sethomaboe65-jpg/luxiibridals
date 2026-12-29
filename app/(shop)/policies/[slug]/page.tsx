import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/catalogue';
import { policyNames, type PolicyKey } from '@/lib/settings';
import { whatsappLink } from '@/lib/whatsapp';

type Props = { params: Promise<{ slug: string }> };
const known = (slug: string): slug is PolicyKey => Object.hasOwn(policyNames, slug);
export const generateStaticParams = () => Object.keys(policyNames).map((slug) => ({ slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: known(slug) ? policyNames[slug] : 'Page not found' };
}
export default async function Policy({ params }: Props) {
  const { slug } = await params;
  if (!known(slug)) notFound();
  const { policies, contact } = await getSettings();
  return (
    <div className="wrap section !pt-12"><h1>{policyNames[slug]}</h1>
      {policies[slug]
        ? <div className="prose-text mt-7">{policies[slug]}</div>
        : <p className="notice mt-7 max-w-[60ch]">This policy is not published yet. Before you order, <a className="link" href={whatsappLink(contact.whatsapp, `Hello Luxii Bridals, I have a question about ${policyNames[slug].toLowerCase()}.`)} target="_blank" rel="noreferrer">ask us on WhatsApp</a>.</p>}
    </div>
  );
}
