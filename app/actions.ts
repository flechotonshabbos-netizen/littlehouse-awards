'use server';

import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { callAwards, getSessionHash, sessionCookie, sessionLifetime } from '@/lib/backend';
import { inviteDigest, ipDigest, sessionDigest } from '@/lib/digests';
import type { ActionState } from '@/lib/types';

const unavailable = 'O site está temporariamente indisponível. Tente novamente.';
const invalidCode = 'Senha inválida. Confira a senha que você recebeu.';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function readField(formData: FormData, field: string) {
  const value = formData.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

export async function signIn(_: ActionState, formData: FormData): Promise<ActionState> {
  const code = readField(formData, 'code').toLowerCase();
  if (!/^[a-z]{2}\d{3}$/.test(code)) return { error: invalidCode };

  const requestHeaders = await headers();
  const ip = requestHeaders.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const bucket = process.env.VERCEL === '1' && ip && isIP(ip) ? ip : 'local';
  const token = randomBytes(32).toString('base64url');

  try {
    const result = await callAwards('awards_sign_in', {
      p_invite_hash: inviteDigest(code),
      p_prefix: code.slice(0, 2),
      p_ip_hash: ipDigest(bucket),
      p_session_hash: sessionDigest(token),
    });

    if (result !== 'ok') {
      return {
        error: result === 'limited'
          ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
          : invalidCode,
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(sessionCookie, token, {
      path: '/',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: sessionLifetime,
    });
  } catch {
    return { error: unavailable };
  }
  redirect('/awards');
}

export async function signOut() {
  const sessionHash = await getSessionHash();
  try {
    if (sessionHash) await callAwards('awards_sign_out', { p_session_hash: sessionHash });
  } catch {
    // A remoção do cookie ainda encerra a sessão deste navegador.
  }
  (await cookies()).delete(sessionCookie);
  redirect('/');
}

async function mutate(
  action: (sessionHash: string) => Promise<string>,
  invalid: string,
  duplicate = 'Seu voto já foi registrado.',
): Promise<ActionState> {
  const sessionHash = await getSessionHash();
  if (!sessionHash) redirect('/');

  let result: string;
  try {
    result = await action(sessionHash);
  } catch {
    return { error: unavailable };
  }

  if (result === 'unauthorized') {
    (await cookies()).delete(sessionCookie);
    redirect('/');
  }
  revalidatePath('/awards');
  if (result === 'ok') return { ok: true };
  if (result === 'closed') return { error: 'A votação já encerrou.' };
  if (result === 'duplicate') return { error: duplicate };
  return { error: invalid };
}

export async function createTheme(_: ActionState, formData: FormData): Promise<ActionState> {
  const title = readField(formData, 'title');
  const options = formData.getAll('option').map((value) => typeof value === 'string' ? value.trim() : '');
  const unique = new Set(options.map((option) => option.toLowerCase()));

  if (!title || title.length > 100 || options.length < 2 || options.length > 20
    || options.some((option) => !option || option.length > 80) || unique.size !== options.length) {
    return { error: 'Informe um título e pelo menos duas opções diferentes.' };
  }

  return mutate(
    (p_session_hash) => callAwards('awards_create_theme', { p_session_hash, p_title: title, p_options: options }),
    'Confira o título e as opções do tema.',
  );
}

export async function castVote(_: ActionState, formData: FormData): Promise<ActionState> {
  const theme = readField(formData, 'theme');
  const option = readField(formData, 'option');
  if (!uuid.test(theme) || !uuid.test(option)) return { error: 'Escolha uma opção.' };

  return mutate(
    (p_session_hash) => callAwards('awards_vote', { p_session_hash, p_theme: theme, p_option: option }),
    'Escolha uma opção deste tema.',
  );
}

export async function castHighlightVote(_: ActionState, formData: FormData): Promise<ActionState> {
  const theme = readField(formData, 'theme');
  if (!uuid.test(theme)) return { error: 'Escolha um tema.' };

  return mutate(
    (p_session_hash) => callAwards('awards_vote_highlight', { p_session_hash, p_theme: theme }),
    'Escolha um dos temas disponíveis.',
    'Seu voto de relevância já foi registrado.',
  );
}
