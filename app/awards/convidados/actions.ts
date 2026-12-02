'use server';

import { revalidatePath } from 'next/cache';
import { callAwards, getSessionHash } from '@/lib/backend';
import { guestsPath, guestIdPattern, organizerPhotosPath } from '@/lib/guest-photos';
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

export async function setGuestPhotoLike(_: ActionState, data: FormData): Promise<ActionState> {
  const session = await getSessionHash();
  const photo = data.get('photoId');
  const liked = data.get('liked');
  if (!session || typeof photo !== 'string' || !guestIdPattern.test(photo) || (liked !== 'true' && liked !== 'false')) {
    return { error: 'Não foi possível alterar a curtida.' };
  }

  try {
    const result = await callAwards('awards_set_photo_like', {
      p_session_hash: session,
      p_photo_id: photo,
      p_liked: liked === 'true',
    });
    if (result === 'ok' || result === 'stale') revalidatePath(guestsPath);
    if (result === 'ok') return { ok: true };
    if (result === 'stale') return { error: 'A foto mudou. Confira a nova imagem antes de curtir.' };
    return { error: 'Não foi possível alterar a curtida.' };
  } catch {
    return { error: 'Não foi possível salvar a curtida. Tente novamente.' };
  }
}
