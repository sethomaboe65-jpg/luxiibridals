'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

const groups: [string, [string, string][]][] = [
  ['Sales', [['/admin', 'Overview'], ['/admin/orders', 'Orders'], ['/admin/enquiries', 'Custom enquiries'], ['/admin/customers', 'Customers']]],
  ['Shop', [['/admin/products', 'Products'], ['/admin/categories', 'Categories'], ['/admin/inventory', 'Inventory']]],
  ['Website', [['/admin/content', 'Pages and policies'], ['/admin/gallery', 'Gallery'], ['/admin/testimonials', 'Testimonials']]],
  ['Setup', [['/admin/settings', 'Settings'], ['/admin/audit', 'Change log']]],
];
export function AdminNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="inline-flex min-h-11 items-center gap-2 font-semibold lg:hidden" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen(!open)}>{open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} Menu</button>
      <nav id="admin-nav" aria-label="Admin" className={`${open ? 'grid' : 'hidden'} gap-5 pt-3 pb-5 sm:grid-cols-2 lg:grid lg:grid-cols-1 lg:pt-6`}>
        {groups.map(([name, links]) => (
          <div key={name}><p className="px-3 text-sm text-[#cfc6b8]">{name}</p>
            <ul className="mt-1">{links.map(([href, label]) => {
              const current = href === '/admin' ? path === href : path.startsWith(href);
              return <li key={href}><Link href={href} onClick={() => setOpen(false)} aria-current={current ? 'page' : undefined} className="block rounded-lg px-3 py-2 hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-ink">{label}</Link></li>;
            })}</ul></div>
        ))}
      </nav>
    </>
  );
}
