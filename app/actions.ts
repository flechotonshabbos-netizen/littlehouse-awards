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

function readFields(formData: FormData, field: string) {
  return formData.getAll(field).map((value) => typeof value === 'string' ? value.trim() : '');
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
  errors: Record<string, string> = {},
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
  return { error: errors[result] ?? invalid };
}

export async function createTheme(_: ActionState, formData: FormData): Promise<ActionState> {
  const title = readField(formData, 'title');
  const description = readField(formData, 'description');
  const count = readField(formData, 'nomineeCount');
  const nominees = readFields(formData, 'nominee');
  const freeOptions = readFields(formData, 'option');
  const total = nominees.length + freeOptions.length;

  if (!title || title.length > 100) return { error: 'Informe um título de até 100 caracteres.' };
  if (description.length > 500) return { error: 'A descrição deve ter até 500 caracteres.' };

  const nomineeError = 'Selecione a quantidade indicada de convidados diferentes da lista.';
  if (!/^(?:[0-9]|1[0-7])$/.test(count) || nominees.length !== Number(count)
    || nominees.some((id) => !uuid.test(id)) || new Set(nominees.map((id) => id.toLowerCase())).size !== nominees.length) {
    return { error: nomineeError };
  }
  if (total < 2 || total > 20 || freeOptions.some((option) => !option || option.length > 80)
    || new Set(freeOptions.map((option) => option.toLowerCase())).size !== freeOptions.length) {
    return { error: 'Informe de 2 a 20 opções diferentes, com até 80 caracteres por opção livre.' };
  }

  return mutate(
    (p_session_hash) => callAwards('awards_create_theme_by_ids', {
      p_session_hash,
      p_title: title,
      p_description: description || null,
      p_nominee_count: Number(count),
      p_nominee_ids: nominees,
      p_free_options: freeOptions,
    }),
    'Confira o título e as opções do tema.',
    { nominees: nomineeError, guest_option: 'Para indicar um convidado, selecione o nome na lista de indicados.' },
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

export async function setRelevanceVote(_: ActionState, formData: FormData): Promise<ActionState> {
  const theme = readField(formData, 'theme');
  const vote = readField(formData, 'relevance');
  if (!uuid.test(theme) || (vote !== '-1' && vote !== '0' && vote !== '1')) {
    return { error: 'O voto de relevância é inválido.' };
  }
  const value = vote === '1' ? 1 : vote === '-1' ? -1 : 0;

  return mutate(
    (p_session_hash) => callAwards('awards_set_relevance_vote', { p_session_hash, p_theme: theme, p_value: value }),
    'Esse tema já não está disponível.',
  );
}
