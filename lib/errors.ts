export type ActionState = { ok?: string; error?: string; redirect?: string };

/** Database rules raise 'CODE|Sentence for people'. Anything else stays in the server log. */
export function friendly(error: { message?: string; code?: string } | null | undefined): string {
  const message = error?.message ?? '';
  const match = message.match(/^([A-Z_]+)\|([\s\S]+)$/);
  if (match) return match[2];
  if (error?.code === '23505') return 'That name, web address or SKU is already used. Choose a different one.';
  if (error?.code === '23514') return 'One of those values is not allowed. Check the form and try again.';
  console.error('[luxii] unexpected error:', error?.code ?? '', message);
  return 'Something went wrong on our side. Try again in a moment.';
}
export const errorCode = (error: { message?: string } | null | undefined) => error?.message?.match(/^([A-Z_]+)\|/)?.[1] ?? null;
