import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { getSettings } from '@/lib/catalogue';
import { isConfigured } from '@/lib/env';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const { contact } = await getSettings();
  return (
    <div className="flex min-h-dvh flex-col">
      {!isConfigured && <p className="bg-ink px-4 py-2 text-center text-sm text-white">Preview with sample pieces. Connect the database to show the real shop.</p>}
      <Header />
      <main id="main">{children}</main>
      <Footer contact={contact} />
    </div>
  );
}
