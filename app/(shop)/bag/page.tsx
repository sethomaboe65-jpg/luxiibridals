import type { Metadata } from 'next';
import { BagView } from '@/components/BagView';
import { getProducts } from '@/lib/catalogue';

export const metadata: Metadata = { title: 'Your bag', robots: { index: false } };
export default async function Bag() {
  return <div className="wrap section !pt-12"><h1 className="mb-8">Your bag</h1><BagView products={await getProducts()} /></div>;
}
