'use client';
import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { adjustStock } from '@/app/admin/inventory/actions';
import { ActionForm } from '@/components/ActionForm';
import { Field, Select } from '@/components/Field';

/** "Update" on a stock row: say what happened and how many. */
export function StockDialog({ item, name, onHand, label = 'Update', tone = 'btn btn-ghost' }: { item: string; name: string; onHand: number; label?: string; tone?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('stock_received');
  return (
    <>
      <button type="button" className={tone} aria-label={`${label} ${name}`} onClick={() => { setType('stock_received'); setOpen(true); ref.current?.showModal(); }}>{label}</button>
      <dialog ref={ref} aria-label={`Update ${name}`} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto w-[min(440px,calc(100vw-32px))] rounded-xl p-0 text-left whitespace-normal backdrop:bg-black/45">
        {open && <div className="p-6">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2>{name}</h2><p className="mt-1 text-quiet">{onHand} on the shelf</p></div><button type="button" aria-label="Close" className="-m-2 p-2" onClick={() => ref.current?.close()}><X size={22} aria-hidden /></button></div>
          <ActionForm action={adjustStock.bind(null, item)} submit="Save" className="grid gap-4">
            <Select label="What happened" name="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="stock_received">I made or received more</option><option value="sold_in_person">Sold in person, not through the website</option><option value="stocktake_correction">I counted the shelf</option>
              <option value="customer_return">A customer returned it</option><option value="damaged">Damaged or lost</option><option value="manual_increase">Add for another reason</option><option value="manual_decrease">Remove for another reason</option>
            </Select>
            <Field label={type === 'stocktake_correction' ? 'How many are on the shelf?' : 'How many?'} name="quantity" type="number" inputMode="numeric" min={type === 'stocktake_correction' ? 0 : 1} required autoFocus />
            <Field label="Note (optional)" name="reason" maxLength={280} />
          </ActionForm>
        </div>}
      </dialog>
    </>
  );
}
