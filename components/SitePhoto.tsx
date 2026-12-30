'use client';
import Image, { type ImageProps } from 'next/image';

const fromUnsplash = ({ src, width, quality }: { src: string; width: number; quality?: number }) =>
  `${src}?auto=format&fit=crop&w=${width}&q=${quality ?? 75}`;

/** Fills its box with a photo from this site, or from Unsplash at the size needed. */
export function SitePhoto(props: Omit<ImageProps, 'fill' | 'src'> & { src: string }) {
  const { alt, src, ...rest } = props;
  return <Image {...rest} src={src} alt={alt} fill loader={src.startsWith('https://images.unsplash.com/') ? fromUnsplash : undefined} />;
}
