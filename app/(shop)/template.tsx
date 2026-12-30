/** A template is made afresh for every page, so each one fades in. */
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
