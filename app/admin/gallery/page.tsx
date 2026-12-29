import type { Metadata } from 'next';
import Image from 'next/image';
import { addGalleryItem, deleteGalleryItem, saveGalleryItem } from './actions';
import { ActionForm } from '@/components/ActionForm';
import { Badge, PageHead } from '@/components/admin';
import { Check, Field } from '@/components/Field';
import { adminDb, check } from '@/lib/admin';
import { mediaUrl } from '@/lib/env';

export const metadata: Metadata = { title: 'Gallery' };
type Item = { id: string; path: string; caption: string; alt_text: string; shows_customer: boolean; permission_confirmed: boolean; approved: boolean; sort_order: number };
function Fields({ g, k, next = 0 }: { g?: Item; k: string; next?: number }) {
  return <>
    <div className="field"><label htmlFor={`${k}-alt`}>Describe the photo</label><input id={`${k}-alt`} name="alt_text" className="input" required maxLength={200} defaultValue={g?.alt_text} /></div>
    <div className="field"><label htmlFor={`${k}-cap`}>Caption (optional)</label><input id={`${k}-cap`} name="caption" className="input" maxLength={200} defaultValue={g?.caption} /></div>
    <div className="field"><label htmlFor={`${k}-pos`}>Position</label><input id={`${k}-pos`} name="sort_order" type="number" min={0} className="input" defaultValue={g?.sort_order ?? next} /></div>
    <Check name="shows_customer" defaultChecked={g?.shows_customer ?? true} label="A customer or guest can be recognised" />
    <Check name="permission_confirmed" defaultChecked={g?.permission_confirmed} label="They agreed to this photo being public" />
    <Check name="approved" defaultChecked={g?.approved} label="Show on the website" />
  </>;
}
export default async function GalleryAdmin() {
  const db = await adminDb();
  const rows = check(await db.from('gallery_items').select('*').order('sort_order')) as Item[];
  return (
    <>
      <PageHead title="Gallery" />
      <details className="panel mb-6" open={rows.length === 0}><summary className="font-semibold text-plum">Add a photo</summary><ActionForm action={addGalleryItem} submit="Add photo" clear className="mt-4 grid max-w-xl gap-4"><Field label="Photo" name="image" type="file" accept="image/*" required hint="Use your own photos only." /><Fields k="new" next={rows.length + 1} /></ActionForm></details>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{rows.map((g) => <li key={g.id} className="panel grid content-start gap-4"><div className="relative aspect-[4/5] overflow-hidden rounded-md bg-blush"><Image src={mediaUrl(g.path)} alt={g.alt_text} fill sizes="360px" className="object-cover" /></div><div><Badge>{g.approved ? 'approved' : 'hidden'}</Badge></div><ActionForm action={saveGalleryItem.bind(null, g.id)} submit="Save" className="grid gap-3"><Fields g={g} k={g.id} /></ActionForm><ActionForm action={deleteGalleryItem.bind(null, g.id)} submit="Delete photo" tone="link" confirm="Delete this photo for good?" /></li>)}</ul>
    </>
  );
}
