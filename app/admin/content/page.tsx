import type { Metadata } from 'next';
import Image from 'next/image';
import { saveFaq, saveHero, savePolicies, savePromo, saveStory } from '../settings/actions';
import { ActionForm } from '@/components/ActionForm';
import { PageHead } from '@/components/admin';
import { Area, Check } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { mediaUrl } from '@/lib/env';
import { parseSettings, policyNames, type PolicyKey } from '@/lib/settings';

export const metadata: Metadata = { title: 'Pages and policies' };
export default async function Content() {
  const db = await adminDb();
  const s = parseSettings(check(await db.from('store_settings').select('key, value')));
  const c = s.content;
  return (
    <>
      <PageHead title="Pages and policies" />
      <div className="grid gap-6">
        <section className="panel"><h2 className="mb-4">Top of the home page</h2><ActionForm action={saveHero} submit="Save home page" className="grid gap-4"><PageFields k="hero" title={c.hero_title} text={c.hero_text} image={c.hero_image} alt={c.hero_image_alt} hint="Your photo replaces the starting pictures of brides. A wide one works best." /></ActionForm></section>
        <section className="panel"><h2 className="mb-1">Promo board</h2><p className="mb-4 text-quiet">The moving board on the home page. Clear a heading and its text to remove one, or clear them all to hide the board. Only advertise offers you will honour.</p>
          <ActionForm action={savePromo} submit="Save promo board" className="grid gap-5">{[...s.promo.items, ...(s.promo.items.length < 8 ? [{ title: '', text: '', button: '', link: '' }] : [])].map((p, i) => <div key={`${i}-${p.title}`} className="grid gap-3 border-b border-line pb-5 sm:grid-cols-2">{([['title', 'Heading', 60], ['text', 'Text', 160], ['button', 'Button words', 30], ['link', 'Where the button goes', 300]] as const).map(([k, label, max]) => <div key={k} className="field"><label htmlFor={`promo-${k}${i}`}>{label}</label><input id={`promo-${k}${i}`} name={k} className="input" maxLength={max} defaultValue={p[k]} placeholder={k === 'link' ? '/shop' : undefined} /></div>)}</div>)}</ActionForm></section>
        <section className="panel"><h2 className="mb-4">Our story</h2><ActionForm action={saveStory} submit="Save story" className="grid gap-4"><PageFields k="story" title={c.story_title} text={c.story_text} image={c.story_image} alt={c.story_image_alt} hint="A photo of the maker or the studio." /></ActionForm></section>
        <section className="panel"><h2 className="mb-1">Questions and answers</h2><p className="mb-4 text-quiet">Clear both boxes to remove a question. Save to get more empty rows.</p>
          <ActionForm action={saveFaq} submit="Save questions" className="grid gap-5">{[...s.faq.items, { question: '', answer: '' }, { question: '', answer: '' }].map((f, i) => <div key={`${i}-${f.question}`} className="grid gap-3 border-b border-line pb-5"><div className="field"><label htmlFor={`q${i}`}>Question</label><input id={`q${i}`} name="question" className="input" maxLength={200} defaultValue={f.question} /></div><div className="field"><label htmlFor={`a${i}`}>Answer</label><textarea id={`a${i}`} name="answer" className="input" maxLength={2000} defaultValue={f.answer} /></div></div>)}</ActionForm></section>
        <section className="panel"><h2 className="mb-1">Policies</h2><p className="mb-4 text-quiet">Customers agree to these at checkout, so write what you really do. Have someone who knows Ghanaian consumer and data protection law read them. An empty policy tells customers to ask you.</p>
          <ActionForm action={savePolicies} submit="Save policies" className="grid gap-5">{(Object.keys(policyNames) as PolicyKey[]).map((k) => <Area key={k} label={policyNames[k]} name={k} rows={7} maxLength={20000} defaultValue={s.policies[k]} />)}</ActionForm></section>
      </div>
    </>
  );
}
function PageFields({ k, title, text, image, alt, hint }: { k: string; title: string; text: string; image: string; alt: string; hint: string }) {
  return <>
    <div className="field"><label htmlFor={`${k}-t`}>Heading</label><input id={`${k}-t`} name="title" className="input" required maxLength={120} defaultValue={title} /></div>
    <div className="field"><label htmlFor={`${k}-x`}>Text</label><textarea id={`${k}-x`} name="text" className="input" rows={5} defaultValue={text} /></div>
    {image && <div className="relative h-52 w-40 overflow-hidden rounded-md bg-blush"><Image src={mediaUrl(image)} alt={alt} fill sizes="160px" className="object-cover" /></div>}
    <div className="grid gap-4 sm:grid-cols-2"><div className="field"><label htmlFor={`${k}-i`}>{image ? 'Replace the photo' : 'Photo'}</label><span className="hint">{hint}</span><input id={`${k}-i`} name="image" type="file" accept="image/*" className="input" /></div><div className="field"><label htmlFor={`${k}-a`}>Describe the photo</label><span className="hint">For people who cannot see it.</span><input id={`${k}-a`} name="alt" className="input" maxLength={200} defaultValue={alt} /></div></div>
    {image && <Check name="remove_image" label="Remove the photo" />}
  </>;
}
