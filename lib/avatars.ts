import 'server-only';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import sharp from 'sharp';
import { isAwardsSameOrigin } from '@/lib/awards-request';
import { callAwards, getAwardsClient, getSessionHash } from '@/lib/backend';
import {
  avatarMaxBytes, avatarMimeTypes, guestsPath, guestIdPattern, organizerPhotosPath,
} from '@/lib/guest-photos';
import { getOrganizerUnlockHash } from '@/lib/organizer';

const formats = new Set(['jpeg', 'png', 'webp']);
const invalidFile = 'Escolha uma imagem JPG, PNG ou WebP válida.';
const tooLarge = 'Escolha uma imagem de até 3 MB.';
const unavailable = 'Não foi possível atualizar a foto. Tente novamente.';
const forbidden = 'Você não tem permissão para alterar essa foto.';
const claimed = 'O convidado já fez a própria escolha de foto.';

function bucket() {
  return getAwardsClient().storage.from('awards-avatars');
}

function photoKey(photoId: string) {
  return photoId + '.webp';
}

async function discardPhoto(photoId: string) {
  try {
    const { error } = await bucket().remove([photoKey(photoId)]);
    if (error) console.error('Falha na limpeza de foto do Awards', error.name);
  } catch {
    console.error('Falha na limpeza de foto do Awards');
  }
}

// Sem sessão, a foto só aparece depois da revelação (apresentação pública).
export async function downloadGuestPhoto(session: string | null, photoId: string) {
  const visible = session
    ? await callAwards('awards_avatar_visible', { p_session_hash: session, p_photo_id: photoId })
    : await callAwards('awards_public_avatar_visible', { p_photo_id: photoId });
  if (!visible) return null;
  const { data, error } = await bucket().download(photoKey(photoId));
  return error ? null : data;
}

function fail(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function handleAvatarUpload(request: Request, admin = false) {
  if (!isAwardsSameOrigin(request)) {
    return fail('Envie a foto a partir da página do Awards.', 403);
  }

  const session = await getSessionHash();
  if (!session) return fail('Entre com seu convite para alterar uma foto.', 401);
  const unlock = admin ? await getOrganizerUnlockHash() : null;
  if (admin && !unlock) return fail('Desbloqueie o painel de Organização novamente.', 403);

  try {
    const directory = await callAwards('awards_guest_list', {
      p_session_hash: session,
      p_admin: admin,
      p_unlock_hash: unlock,
    });
    if (!directory) return fail(admin ? 'Desbloqueie o painel de Organização novamente.' : forbidden, 403);
    if (Number(request.headers.get('content-length')) > avatarMaxBytes + 64 * 1024) {
      return fail(tooLarge, 413);
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return fail(invalidFile, 400);
    }

    const target = formData.get('guestId');
    const selected = admin && typeof target === 'string' && guestIdPattern.test(target)
      ? directory.guests.find(({ id }) => id === target)
      : null;
    if (admin && !selected) return fail('Selecione um convidado válido.', 400);
    if (selected && !selected.canSeed) return fail(claimed, 409);
    if (!admin && target !== null) return fail(forbidden, 403);

    const remove = !admin && formData.get('intent') === 'remove';
    let photoId: string | null = null;
    if (!remove) {
      const file = formData.get('photo');
      if (!(file instanceof File) || !file.size || !avatarMimeTypes.includes(file.type)) {
        return fail(invalidFile, 400);
      }
      if (file.size > avatarMaxBytes) return fail(tooLarge, 413);

      let bytes: Buffer;
      try {
        const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 25_000_000 });
        const { format } = await image.metadata();
        if (!format || !formats.has(format)) return fail(invalidFile, 400);
        bytes = await image.autoOrient().resize(512, 512, { fit: 'cover' }).webp({ quality: 82 }).toBuffer();
      } catch {
        return fail(invalidFile, 400);
      }

      photoId = randomUUID();
      const { error } = await bucket().upload(photoKey(photoId), bytes, { contentType: 'image/webp' });
      if (error) return fail(unavailable, 502);
    }

    const result = await callAwards('awards_set_avatar', {
      p_session_hash: session,
      p_target: selected?.id ?? null,
      p_unlock_hash: unlock,
      p_photo_id: photoId,
    });

    if (result.status !== 'ok') {
      if (photoId) await discardPhoto(photoId);
      if (result.status === 'claimed') return fail(claimed, 409);
      return fail(forbidden, 403);
    }

    if (result.previousPhotoId) await discardPhoto(result.previousPhotoId);
    revalidatePath(guestsPath);
    revalidatePath(organizerPhotosPath);
    return Response.json({ ok: true });
  } catch {
    return fail(unavailable, 503);
  }
}
