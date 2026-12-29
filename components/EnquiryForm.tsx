'use client';
import { useRef, useState } from 'react';
import { sendEnquiry } from '@/app/(shop)/custom/actions';
import { shrinkForm } from '@/components/compress';
import { Area, Field, Select } from '@/components/Field';
import type { FieldErrors } from '@/lib/validation';
import { enquiryMessage, whatsappLink } from '@/lib/whatsapp';

export function EnquiryForm({ preview, whatsapp }: { preview: boolean; whatsapp: string }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ number: string; link: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const [opened] = useState(() => Date.now());

  if (done) {
    return (
      <div ref={top} tabIndex={-1} role="status" className="notice notice-good">
        <h2 className="text-3xl">We have your enquiry</h2>
        <p className="mt-2">Your reference is <strong>{done.number}</strong>. To talk it through straight away, send us a message with the same details.</p>
        <a className="btn mt-5" href={done.link} target="_blank" rel="noreferrer">Message us on WhatsApp</a>
      </div>
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (k: string) => String(form.get(k) ?? '').trim();
    const details = { name: get('name'), occasion: get('occasion'), eventDate: get('event_date'), colours: get('colours'), quantity: get('quantity'), budget: get('budget'), description: get('description') };
    if (preview) { window.location.assign(whatsappLink(whatsapp, enquiryMessage(details))); return; }
    setBusy(true);
    setErrors({});
    try {
      const images = form.getAll('images').filter((f) => f instanceof File && f.size > 0).length;
      if (images > 3) throw new Error('Choose up to 3 pictures.');
      form.set('elapsed', String(Date.now() - opened));
      const result = await sendEnquiry(await shrinkForm(form));
      if (result.number) setDone({ number: result.number, link: whatsappLink(whatsapp, enquiryMessage({ ...details, number: result.number, images })) });
      else setErrors(result.errors ?? { form: 'Something went wrong. Try again.' });
    } catch (err) {
      setErrors({ form: err instanceof Error && err.message ? err.message : 'We could not send this. Check your connection and try again.' });
    }
    setBusy(false);
    requestAnimationFrame(() => top.current?.focus());
  }

  return (
    <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
      <div ref={top} tabIndex={-1} role="alert" className={`sm:col-span-2 ${Object.keys(errors).length ? 'notice notice-bad' : 'sr-only'}`}>
        {errors.form ?? (Object.keys(errors).length ? 'Check the fields marked below.' : '')}
      </div>
      <Field label="Your name" name="name" autoComplete="name" required maxLength={120} error={errors.name} />
      <Field label="Phone or WhatsApp number" name="phone" type="tel" autoComplete="tel" required error={errors.phone} />
      <Field label="Email (optional)" name="email" type="email" autoComplete="email" error={errors.email} />
      <Select label="Occasion" name="occasion" error={errors.occasion}>
        <option>My wedding</option><option>I am in the bridal party</option><option>I am a wedding guest</option><option>Another occasion</option>
      </Select>
      <Field label="Event date (optional)" name="event_date" type="date" error={errors.event_date} />
      <Field label="Quantity (optional)" name="quantity" inputMode="numeric" placeholder="e.g. 5 for bridesmaids" error={errors.quantity} />
      <Field label="Colours or outfit (optional)" name="colours" maxLength={200} placeholder="e.g. gold and champagne dress" error={errors.colours} />
      <Field label="Budget (optional)" name="budget" maxLength={80} placeholder="e.g. up to GH₵500" error={errors.budget} />
      <Area className="sm:col-span-2" label="What would you like made?" name="description" required minLength={10} maxLength={3000} error={errors.description} />
      {!preview && <Field className="sm:col-span-2" label="Pictures that inspire you (optional)" name="images" type="file" accept="image/*" multiple hint="Up to 3. Only our team can see them." error={errors.images} />}
      <div aria-hidden="true" className="absolute -left-[9999px]"><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="sm:col-span-2"><button className="btn" disabled={busy}>{busy ? 'Sending…' : preview ? 'Continue to WhatsApp' : 'Send enquiry'}</button></div>
    </form>
  );
}
