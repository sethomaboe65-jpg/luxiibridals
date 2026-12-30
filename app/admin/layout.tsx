import type { Metadata } from 'next';
import Link from 'next/link';
import { signOut } from '@/app/(account)/actions';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s | Luxii admin' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return (
    <div className="admin min-h-dvh lg:grid lg:grid-cols-[230px_1fr]">
      <aside className="bg-ink px-4 py-3 text-white lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:py-6">
        <Link href="/admin" className="block px-3 font-display text-2xl font-semibold max-lg:float-right">Luxii Bridals</Link>
        <AdminNav />
        <div className="hidden border-t border-white/20 px-3 pt-4 text-sm lg:block"><p className="break-all text-[#cfc6b8]">{email}</p><Link href="/" className="mt-2 inline-block py-1 underline">View the shop</Link><form action={signOut}><button className="py-1 underline">Sign out</button></form></div>
      </aside>
      <main className="min-w-0 px-4 py-7 sm:px-8 lg:py-9"><div className="mx-auto max-w-[1160px]">{children}</div></main>
    </div>
  );
}
