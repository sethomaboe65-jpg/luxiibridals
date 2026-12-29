// NEXT_PUBLIC_ values are safe in the browser. Everything else is read only by
// files marked 'server-only'.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

/** Without a database the site runs as a preview: sample pieces, WhatsApp only. */
export const isConfigured = Boolean(supabaseUrl && supabaseKey);

export const mediaUrl = (path: string) => `${supabaseUrl}/storage/v1/object/public/media/${path}`;
