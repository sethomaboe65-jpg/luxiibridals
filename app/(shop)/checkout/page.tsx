import type { Metadata } from 'next';
import { CheckoutForm } from '@/components/CheckoutForm';
import { currentUser } from '@/lib/auth';
import { getDeliveryZones, getProducts, getSettings } from '@/lib/catalogue';
import { isConfigured } from '@/lib/env';
import { paystackReady } from '@/lib/paystack';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };
export default async function Checkout() {
  const [products, zones, settings, user] = await Promise.all([getProducts(), getDeliveryZones(), getSettings(), currentUser()]);
  return (
    <div className="wrap section !pt-12"><h1 className="mb-9">Checkout</h1>
      <CheckoutForm products={products} zones={zones} tax={settings.tax} preview={!isConfigured} canPayOnline={isConfigured && paystackReady()} whatsapp={settings.contact.whatsapp} email={user?.email ?? ''} />
    </div>
  );
}
