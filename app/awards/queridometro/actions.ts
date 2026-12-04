'use server';

import { callAwards } from '@/lib/backend';
import { mutate, uuidPattern } from '@/lib/mutate';
import { queridometroOptions } from '@/lib/types';
import type { ActionState } from '@/lib/types';

const emojiIds: readonly string[] = queridometroOptions.map(({ id }) => id);

export async function saveQueridometro(_: ActionState, formData: FormData): Promise<ActionState> {
  const votes: { guestId: string; emoji: (typeof queridometroOptions)[number]['id'] }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('emoji-') || typeof value !== 'string' || !value) continue;
    const guestId = key.slice(6);
    if (!uuidPattern.test(guestId) || !emojiIds.includes(value)) return { error: 'Escolha emojis válidos.' };
    votes.push({ guestId: guestId.toLowerCase(), emoji: value as (typeof votes)[number]['emoji'] });
  }
  if (!votes.length) return { error: 'Escolha pelo menos um emoji para enviar.' };

  return mutate(
    (p_session_hash) => callAwards('awards_set_queridometro', { p_session_hash, p_votes: votes }),
    'Não foi possível salvar o queridômetro.',
    {},
    ['/awards/queridometro'],
  );
}
