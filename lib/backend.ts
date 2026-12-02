import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { sessionDigest } from '@/lib/digests';
import type { Dashboard } from '@/lib/types';

export const sessionCookie = 'littlehouse_session';
export const sessionLifetime = 7 * 24 * 60 * 60;

type Rpc = {
  awards_sign_in: {
    args: { p_invite_hash: string; p_prefix: string; p_ip_hash: string; p_session_hash: string };
    result: 'ok' | 'invalid' | 'limited';
  };
  awards_sign_out: { args: { p_session_hash: string }; result: null };
  awards_dashboard: { args: { p_session_hash: string }; result: Dashboard | null };
  awards_create_theme: {
    args: {
      p_session_hash: string;
      p_title: string;
      p_description: string | null;
      p_nominee_count: number;
      p_nominees: string[];
      p_free_options: string[];
    };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'nominees' | 'guest_option';
  };
  awards_vote: {
    args: { p_session_hash: string; p_theme: string; p_option: string };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'duplicate';
  };
  awards_vote_highlight: {
    args: { p_session_hash: string; p_theme: string };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'duplicate';
  };
};

type Database = {
  public: {
    Tables: Record<never, never>;
    Views: Record<never, never>;
    Functions: { [Name in keyof Rpc]: { Args: Rpc[Name]['args']; Returns: Rpc[Name]['result'] } };
  };
};

let supabase: ReturnType<typeof createClient<Database>> | undefined;

export async function callAwards<Name extends keyof Rpc>(
  name: Name,
  args: Rpc[Name]['args'],
): Promise<Rpc[Name]['result']> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Configuração do Supabase incompleta.');

  supabase ??= createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });

  const { data, error } = await supabase.rpc<Name, Rpc[Name]['args']>(name, args);

  if (error) {
    console.error('Falha na operação do Awards', name, error.code);
    throw new Error('O banco do Awards está indisponível.');
  }
  return data as unknown as Rpc[Name]['result'];
}

export async function getSessionHash() {
  const token = (await cookies()).get(sessionCookie)?.value;
  return token && /^[a-zA-Z0-9_-]{43}$/.test(token) ? sessionDigest(token) : null;
}

export function getCeremonyDate() {
  const date = process.env.CEREMONY_DATE?.trim();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  const instant = new Date(date + 'T12:00:00Z');
  if (Number.isNaN(instant.getTime()) || instant.toISOString().slice(0, 10) !== date) return null;

  return {
    iso: date,
    label: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(instant),
  };
}
