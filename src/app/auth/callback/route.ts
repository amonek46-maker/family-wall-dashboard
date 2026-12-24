import { NextResponse } from 'next/server';
import { hasGoogleRefreshToken, saveGoogleRefreshToken } from '@/lib/google-calendar/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.session) {
      const { user, provider_refresh_token: refreshToken } = data.session;
      if (refreshToken) {
        await saveGoogleRefreshToken(user.id, refreshToken);
      }

      if (await hasGoogleRefreshToken(user.id)) {
        return NextResponse.redirect(`${origin}/`);
      }
      return NextResponse.redirect(`${origin}/?error=google_refresh_token_missing`);
    }
  }
  return NextResponse.redirect(`${origin}/?error=auth`);
}
