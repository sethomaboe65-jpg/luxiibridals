/**
 * Shrinks a photo in the browser before upload: phone photos are often larger
 * than the 4 MB limit, and redrawing also removes location data.
 */
export async function shrinkImage(file: File, maxSide = 1800): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`"${file.name}" could not be opened. Use a JPG, PNG or WebP picture.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
  if (!blob) throw new Error(`"${file.name}" could not be prepared. Try another picture.`);
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

/** Replaces every picture in a form with a smaller copy. */
export async function shrinkForm(form: FormData) {
  const names = new Set([...form.entries()].filter(([, v]) => v instanceof File).map(([k]) => k));
  let total = 0;
  for (const name of names) {
    const files = form.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);
    form.delete(name);
    for (const f of files) {
      const small = await shrinkImage(f);
      total += small.size;
      form.append(name, small);
    }
  }
  if (total > 4 * 1024 * 1024) throw new Error('Those pictures are too large together. Send fewer at a time.');
  return form;
}
