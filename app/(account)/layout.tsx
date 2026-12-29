import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { getSettings } from '@/lib/catalogue';

export const metadata = { robots: { index: false } };
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { contact } = await getSettings();
  return <div className="flex min-h-dvh flex-col"><Header /><main id="main" className="wrap section !pt-12">{children}</main><Footer contact={contact} /></div>;
}
