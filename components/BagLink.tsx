'use client';
import Link from 'next/link';
import { useBag } from '@/components/bag';

export function BagLink() {
  const count = useBag().reduce((n, l) => n + l.quantity, 0);
  return (
    <Link href="/bag" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-plum px-5 font-semibold text-white hover:bg-plum-deep">
      Bag <span aria-live="polite"><span className="sr-only">, pieces: </span><span key={count} className="bag-count inline-block">{count}</span></span>
    </Link>
  );
}
