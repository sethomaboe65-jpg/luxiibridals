import Link from 'next/link';

export default function NotFound() {
  return <main className="wrap section"><h1>We could not find that page</h1><p className="lead mt-4">The link may be old, or the piece may have left the shop.</p><Link href="/shop" className="btn mt-7">Browse the shop</Link></main>;
}
