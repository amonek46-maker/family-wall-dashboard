import 'server-only';

import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  error?: string;
  error_description?: string;
};

type StoredRefreshToken = {
  refresh_token_ciphertext: string;
  refresh_token_iv: string;
  refresh_token_auth_tag: string;
};

export class GoogleCalendarAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleCalendarAuthError';
  }
}

let adminClient: SupabaseClient | undefined;

function getAdminClient() {
  if (adminClient) return adminClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }

  adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  return adminClient;
}

function getEncryptionKey() {
  const key = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY;
  if (!key) throw new Error('Missing GOOGLE_TOKEN_ENCRYPTION_KEY.');
  const decoded = Buffer.from(key, 'base64');
  if (decoded.length !== 32) {
    throw new Error('GOOGLE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  return decoded;
}

function encryptRefreshToken(refreshToken: string): StoredRefreshToken {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(refreshToken, 'utf8'), cipher.final()]);
  return {
    refresh_token_ciphertext: ciphertext.toString('base64'),
    refresh_token_iv: iv.toString('base64'),
    refresh_token_auth_tag: cipher.getAuthTag().toString('base64'),
  };
}

function decryptRefreshToken(record: StoredRefreshToken) {
  const key = getEncryptionKey();
  try {
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(record.refresh_token_iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(record.refresh_token_auth_tag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(record.refresh_token_ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new GoogleCalendarAuthError('Stored Google authorization could not be decrypted. Reconnect Google Calendar.');
  }
}

export async function saveGoogleRefreshToken(userId: string, refreshToken: string) {
  const { error } = await getAdminClient()
    .from('google_calendar_tokens')
    .upsert(
      { user_id: userId, ...encryptRefreshToken(refreshToken) },
      { onConflict: 'user_id' }
    );
  if (error) throw new Error(`Could not save Google Calendar authorization: ${error.message}`);
}

export async function hasGoogleRefreshToken(userId: string) {
  const { data, error } = await getAdminClient()
    .from('google_calendar_tokens')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not check Google Calendar authorization: ${error.message}`);
  return Boolean(data);
}

export async function getGoogleAccessToken(userId: string) {
  const { data, error } = await getAdminClient()
    .from('google_calendar_tokens')
    .select('refresh_token_ciphertext, refresh_token_iv, refresh_token_auth_tag')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not load Google Calendar authorization: ${error.message}`);
  if (!data) {
    throw new GoogleCalendarAuthError('Reconnect Google Calendar to grant ongoing access.');
  }
  const refreshToken = decryptRefreshToken(data);

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Missing GOOGLE_OAUTH_CLIENT_ID or GOOGLE_OAUTH_CLIENT_SECRET.');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  });
  const tokenData = (await response.json()) as GoogleTokenResponse;

  if (!response.ok) {
    if (tokenData.error === 'invalid_grant') {
      const { error: deleteError } = await getAdminClient()
        .from('google_calendar_tokens')
        .delete()
        .eq('user_id', userId);
      if (deleteError) {
        throw new Error(`Google authorization expired and could not be cleared: ${deleteError.message}`);
      }
      throw new GoogleCalendarAuthError('Google authorization expired. Reconnect Google Calendar to continue.');
    }
    throw new Error(tokenData.error_description || `Google token refresh failed (${response.status}).`);
  }

  if (!tokenData.access_token) {
    throw new Error('Google token refresh did not return an access token.');
  }

  if (tokenData.refresh_token) {
    await saveGoogleRefreshToken(userId, tokenData.refresh_token);
  }
  return tokenData.access_token;
}
