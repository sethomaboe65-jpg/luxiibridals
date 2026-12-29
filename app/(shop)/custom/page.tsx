import type { Metadata } from 'next';
import { EnquiryForm } from '@/components/EnquiryForm';
import { getSettings } from '@/lib/catalogue';
import { isConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Custom designs', description: 'Ask Luxii Bridals to make a fan, fascinator, tiara or floral piece to your own idea.', alternates: { canonical: '/custom' } };
export default async function Custom() {
  const { contact } = await getSettings();
  return (
    <div className="wrap section !pt-12 grid items-start gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
      <div className="lg:sticky lg:top-28">
        <h1>Tell us what you have in mind</h1>
        <p className="lead mt-5">A fan to match the dress, headpieces for eight bridesmaids, flowers in your colours. Share as much as you know.</p>
        <ol className="mt-9 grid gap-5 border-l-2 border-gold pl-6">
          <li><strong>Send your idea.</strong> Fill in the form with your colours, date and any pictures.</li>
          <li><strong>Agree the details.</strong> We reply with questions or a price.</li>
          <li><strong>Accept your quote.</strong> Nothing is made until you say yes.</li>
        </ol>
      </div>
      <EnquiryForm preview={!isConfigured} whatsapp={contact.whatsapp} />
    </div>
  );
}
