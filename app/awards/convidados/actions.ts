'use server';

import { revalidatePath } from 'next/cache';
import { callAwards, getSessionHash } from '@/lib/backend';
import { guestsPath, organizerPhotosPath } from '@/lib/guest-photos';
import { organizerPath } from '@/lib/organizer';
import type { ActionState } from '@/lib/types';

const invalidName = 'Digite um nome de exibição de 2 a 40 caracteres.';

export async function saveGuestDisplayName(_: ActionState, data: FormData): Promise<ActionState> {
  const session = await getSessionHash();
  if (!session) return { error: 'Entre com seu convite para editar seu nome.' };

  const value = data.get('name');
  if (typeof value !== 'string') return { error: invalidName };
  const name = value.replace(/\s+/gu, ' ').trim().normalize('NFC');
  const length = [...name].length;
  if (length < 2 || length > 40) return { error: invalidName };

  try {
    const result = await callAwards('awards_set_display_name', { p_session_hash: session, p_name: name });
    if (result === 'duplicate') return { error: 'Esse nome já está em uso. Escolha outro.' };
    if (result === 'invalid') return { error: invalidName };
    if (result === 'unauthorized') return { error: 'Entre com seu convite para editar seu nome.' };

    for (const path of [guestsPath, '/awards', organizerPath, organizerPhotosPath]) revalidatePath(path);
    return { ok: true };
  } catch {
    return { error: 'Não foi possível salvar o nome. Tente novamente.' };
  }
}
