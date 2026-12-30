import Image from 'next/image';
import { SitePhoto } from '@/components/SitePhoto';
import { texturePhoto } from '@/lib/bride-photos';
import type { Product } from '@/lib/types';

/** The piece's own photo, or a plain note that it is still to come. */
export function ProductPicture({ product, sizes, eager = false }: { product: Product; sizes: string; eager?: boolean }) {
  const image = product.images[0];
  if (image) return <Image src={image.url} alt={image.alt} fill sizes={sizes} preload={eager} className="object-cover" />;
  return (
    <div className="absolute inset-0 grid place-items-center">
      <SitePhoto src={texturePhoto.src} alt="" sizes={sizes} className="object-cover opacity-45" />
      <span className="relative bg-white/90 px-4 py-2 text-center text-sm">Photo coming soon</span>
    </div>
  );
}
