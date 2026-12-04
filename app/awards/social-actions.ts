'use server';

import { callAwards } from '@/lib/backend';
import { mutate, readField, uuidPattern } from '@/lib/mutate';
import { isSingleEmoji } from '@/lib/types';
import type { ActionState } from '@/lib/types';

const paths = ['/awards'];
const closed = 'A votação já encerrou.';

export async function addThemeComment(_: ActionState, formData: FormData): Promise<ActionState> {
  const theme = readField(formData, 'theme');
  const body = readField(formData, 'body');
  if (!uuidPattern.test(theme)) return { error: 'Tema inválido.' };
  if (!body || body.length > 300) return { error: 'Escreva um comentário de até 300 caracteres.' };

  return mutate(
    (p_session_hash) => callAwards('awards_add_theme_comment', { p_session_hash, p_theme: theme, p_body: body }),
    'Escreva um comentário de até 300 caracteres.',
    { closed, limited: 'Calma! Aguarde alguns segundos antes de comentar de novo.', not_found: 'Esse tema já não existe.' },
    paths,
  );
}

export async function deleteThemeComment(_: ActionState, formData: FormData): Promise<ActionState> {
  const comment = readField(formData, 'comment');
  if (!uuidPattern.test(comment)) return { error: 'Comentário inválido.' };

  return mutate(
    (p_session_hash) => callAwards('awards_delete_theme_comment', { p_session_hash, p_comment: comment }),
    'Não foi possível excluir o comentário.',
    { not_found: 'Esse comentário já não existe.' },
    paths,
  );
}

export async function toggleThemeReaction(_: ActionState, formData: FormData): Promise<ActionState> {
  const theme = readField(formData, 'theme');
  const emoji = readField(formData, 'emoji');
  if (!uuidPattern.test(theme) || !isSingleEmoji(emoji)) return { error: 'Escolha um único emoji.' };

  return mutate(
    (p_session_hash) => callAwards('awards_toggle_theme_reaction', { p_session_hash, p_theme: theme, p_emoji: emoji }),
    'Não foi possível registrar a reação.',
    { closed, not_found: 'Esse tema já não existe.', limited: 'Você já usou 10 emojis neste tema. Remova algum para trocar.' },
    paths,
  );
}
