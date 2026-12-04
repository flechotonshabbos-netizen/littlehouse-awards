'use server';

import { callAwards } from '@/lib/backend';
import { duelMaxDate, duelsPath } from '@/lib/duels';
import { mutate, readField, uuidPattern } from '@/lib/mutate';
import { resultsPath } from '@/lib/awards-paths';
import type { ActionState } from '@/lib/types';

const paths = [duelsPath, resultsPath];

function today() {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function createDuel(_: ActionState, formData: FormData): Promise<ActionState> {
  const title = readField(formData, 'title').replace(/\s+/gu, ' ');
  const a = readField(formData, 'a').replace(/\s+/gu, ' ');
  const b = readField(formData, 'b').replace(/\s+/gu, ' ');
  const atReveal = readField(formData, 'when') === 'reveal';
  const date = readField(formData, 'date');

  if (title.length < 3 || title.length > 100) return { error: 'Informe uma pergunta de 3 a 100 caracteres.' };
  if (!a || !b || a.length > 40 || b.length > 40 || a.toLowerCase() === b.toLowerCase()) {
    return { error: 'Informe dois lados diferentes, com até 40 caracteres cada.' };
  }
  if (!atReveal && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today() || date > duelMaxDate)) {
    return { error: 'Escolha uma data a partir de hoje e até 31 de dezembro de 2026.' };
  }

  return mutate(
    (p_session_hash) => callAwards('awards_create_duel', {
      p_session_hash, p_title: title, p_option_a: a, p_option_b: b,
      p_ends_on: atReveal ? null : date, p_at_reveal: atReveal,
    }),
    'Confira os dados do duelo.',
    {
      date: 'Escolha uma data a partir de hoje e até 31 de dezembro de 2026.',
      limited: 'Você já criou duelos demais nas últimas 24 horas.',
    },
    paths,
  );
}

export async function voteDuel(_: ActionState, formData: FormData): Promise<ActionState> {
  const duel = readField(formData, 'duel');
  const side = readField(formData, 'side');
  if (!uuidPattern.test(duel) || (side !== 'a' && side !== 'b')) return { error: 'Voto inválido.' };

  return mutate(
    (p_session_hash) => callAwards('awards_vote_duel', { p_session_hash, p_duel: duel, p_side: side }),
    'Não foi possível registrar o voto.',
    { closed: 'Esse duelo já terminou.', not_found: 'Esse duelo já não existe.' },
    paths,
  );
}

export async function deleteDuel(_: ActionState, formData: FormData): Promise<ActionState> {
  const duel = readField(formData, 'duel');
  if (!uuidPattern.test(duel)) return { error: 'Duelo inválido.' };

  return mutate(
    (p_session_hash) => callAwards('awards_delete_duel', { p_session_hash, p_duel: duel }),
    'Não foi possível excluir o duelo.',
    { not_found: 'Esse duelo já não existe.', has_votes: 'Duelos com votos ficam guardados para os resultados.' },
    paths,
  );
}
