import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { sessionDigest } from '@/lib/digests';
import type { GuestSlapCount, GuestSlapResult } from '@/lib/guest-slaps';
import type { CinemaSocial, Dashboard, PublicCinema, DuelList, GuestList, GuestResults, OrganizerAccess, OrganizerPreview, OrganizerTheme, PublicSchedule, Queridometro, QueridometroEmoji, QueridometroTotal, ReactionId, RelevanceVote, ThemeSocialData } from '@/lib/types';

export const sessionCookie = 'littlehouse_session';
export const sessionLifetime = 7 * 24 * 60 * 60;

type Rpc = {
  awards_sign_in: {
    args: { p_invite_hash: string; p_prefix: string; p_ip_hash: string; p_session_hash: string };
    result: 'ok' | 'invalid' | 'limited';
  };
  awards_sign_out: { args: { p_session_hash: string }; result: null };
  awards_dashboard: { args: { p_session_hash: string }; result: Dashboard | null };
  awards_guest_results: { args: { p_session_hash: string; p_preview: boolean }; result: GuestResults | null };
  awards_set_display_name: {
    args: { p_session_hash: string; p_name: string };
    result: 'ok' | 'unauthorized' | 'invalid' | 'duplicate';
  };
  awards_guest_list: {
    args: { p_session_hash: string; p_admin: boolean; p_unlock_hash: string | null };
    result: GuestList | null;
  };
  awards_avatar_visible: { args: { p_session_hash: string; p_photo_id: string }; result: boolean };
  awards_set_avatar: {
    args: { p_session_hash: string; p_target: string | null; p_unlock_hash: string | null; p_photo_id: string | null };
    result: { status: 'ok'; previousPhotoId: string | null } | { status: 'unauthorized' | 'claimed' | 'missing' };
  };
  awards_send_guest_slaps: {
    args: { p_session_hash: string; p_viewer_id: string; p_batch_id: string; p_taps: GuestSlapCount[] };
    result: GuestSlapResult;
  };
  awards_tutorial_seen: { args: { p_session_hash: string }; result: boolean | null };
  awards_mark_tutorial_seen: { args: { p_session_hash: string }; result: boolean };
  awards_public_schedule: { args: Record<never, never>; result: PublicSchedule };
  awards_unlock_organizer: {
    args: { p_session_hash: string; p_unlock_hash: string };
    result: boolean;
  };
  awards_organizer_schedule: {
    args: { p_session_hash: string; p_unlock_hash: string | null };
    result: OrganizerAccess | null;
  };
  awards_organizer_themes: {
    args: { p_session_hash: string; p_unlock_hash: string };
    result: OrganizerTheme[] | null;
  };
  awards_organizer_preview: {
    args: { p_session_hash: string; p_unlock_hash: string };
    result: OrganizerPreview | null;
  };
  awards_delete_theme: {
    args: { p_session_hash: string; p_unlock_hash: string; p_theme: string };
    result: 'ok' | 'unauthorized' | 'closed' | 'not_found';
  };
  awards_update_schedule: {
    args: {
      p_session_hash: string;
      p_unlock_hash: string;
      p_ceremony_date: string;
      p_close_local: string | null;
      p_reveal_local: string | null;
    };
    result: 'ok' | 'unauthorized' | 'invalid' | 'fixed' | 'past' | 'order';
  };
  awards_create_theme_by_ids: {
    args: {
      p_session_hash: string;
      p_title: string;
      p_description: string | null;
      p_nominee_count: number;
      p_nominee_ids: string[];
      p_free_options: string[];
    };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'nominees' | 'guest_option';
  };
  awards_update_own_theme: {
    args: {
      p_session_hash: string;
      p_theme: string;
      p_title: string;
      p_description: string | null;
      p_nominee_count: number | null;
      p_nominee_ids: string[] | null;
      p_free_options: string[] | null;
    };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'nominees' | 'guest_option' | 'not_found' | 'options_locked';
  };
  awards_delete_own_theme: {
    args: { p_session_hash: string; p_theme: string };
    result: 'ok' | 'unauthorized' | 'closed' | 'not_found';
  };
  awards_theme_social: { args: { p_session_hash: string }; result: ThemeSocialData | null };
  awards_add_theme_comment: {
    args: { p_session_hash: string; p_theme: string; p_body: string };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'not_found' | 'limited';
  };
  awards_delete_theme_comment: {
    args: { p_session_hash: string; p_comment: string };
    result: 'ok' | 'unauthorized' | 'not_found';
  };
  awards_toggle_theme_reaction: {
    args: { p_session_hash: string; p_theme: string; p_emoji: ReactionId };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'not_found' | 'limited';
  };
  awards_duels: { args: { p_session_hash: string }; result: DuelList | null };
  awards_create_duel: {
    args: {
      p_session_hash: string; p_title: string; p_option_a: string; p_option_b: string;
      p_ends_on: string | null; p_at_reveal: boolean;
    };
    result: 'ok' | 'invalid' | 'unauthorized' | 'date' | 'limited';
  };
  awards_vote_duel: {
    args: { p_session_hash: string; p_duel: string; p_side: 'a' | 'b' };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed' | 'not_found';
  };
  awards_delete_duel: {
    args: { p_session_hash: string; p_duel: string };
    result: 'ok' | 'unauthorized' | 'not_found' | 'has_votes';
  };
  awards_queridometro: { args: { p_session_hash: string; p_day: string | null }; result: Queridometro | null };
  awards_queridometro_totals: { args: { p_session_hash: string }; result: QueridometroTotal[] | null };
  awards_cinema_social: { args: { p_session_hash: string }; result: CinemaSocial | null };
  awards_public_cinema: { args: Record<never, never>; result: PublicCinema | null };
  awards_public_avatar_visible: { args: { p_photo_id: string }; result: boolean };
  awards_set_queridometro: {
    args: { p_session_hash: string; p_votes: { guestId: string; emoji: QueridometroEmoji }[] };
    result: 'ok' | 'invalid' | 'unauthorized';
  };
  awards_vote: {
    args: { p_session_hash: string; p_theme: string; p_option: string };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed';
  };
  awards_set_relevance_vote: {
    args: { p_session_hash: string; p_theme: string; p_value: RelevanceVote };
    result: 'ok' | 'invalid' | 'unauthorized' | 'closed';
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

export function getAwardsClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Configuração do Supabase incompleta.');

  return supabase ??= createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

export async function callAwards<Name extends keyof Rpc>(
  name: Name,
  args: Rpc[Name]['args'],
): Promise<Rpc[Name]['result']> {
  const { data, error } = await getAwardsClient().rpc<Name, Rpc[Name]['args']>(name, args);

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
