import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { isConfigured, siteUrl } from '@/lib/env';
import { userClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/validation';

/** Where links in Supabase's sign-up and password emails arrive. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  if (isConfigured) {
    const { auth } = await userClient();
    const code = q.get('code'), hash = q.get('token_hash'), type = q.get('type') as EmailOtpType | null;
    const { error } = code ? await auth.exchangeCodeForSession(code)
      : hash && type ? await auth.verifyOtp({ token_hash: hash, type }) : { error: true };
    if (!error) return NextResponse.redirect(`${siteUrl}${safeNext(q.get('next'), '/account')}`);
  }
  return NextResponse.redirect(`${siteUrl}/login?expired=1`);
}
