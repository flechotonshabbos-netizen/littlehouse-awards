'use server';

import { revalidatePath } from 'next/cache';
import { callAwards, getSessionHash } from '@/lib/backend';
import { guestsPath, guestIdPattern } from '@/lib/guest-photos';
import type { ActionState } from '@/lib/types';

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
