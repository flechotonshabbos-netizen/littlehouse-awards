'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { callAwards, getSessionHash } from '@/lib/backend';
import { sessionDigest } from '@/lib/digests';
import { getOrganizerUnlockHash, organizerCookie, organizerLifetime, organizerPath, verifyOrganizerKey } from '@/lib/organizer';
import { isCalendarDate, isScheduleInput } from '@/lib/schedule';
import type { ActionState } from '@/lib/types';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export async function unlockOrganizer(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getSessionHash();
  if (!session || !verifyOrganizerKey(formData.get('adminKey'))) {
    return { error: 'Não foi possível desbloquear. Confira a senha de administrador.' };
  }

  const token = randomBytes(32).toString('base64url');
  try {
    const unlocked = await callAwards('awards_unlock_organizer', {
      p_session_hash: session,
      p_unlock_hash: sessionDigest(token),
    });
    if (!unlocked) return { error: 'Acesso restrito à organização.' };

    (await cookies()).set(organizerCookie, token, {
      path: organizerPath,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: organizerLifetime,
    });
  } catch {
    return { error: 'A organização está temporariamente indisponível. Tente novamente.' };
  }
  redirect(organizerPath);
}

const scheduleErrors = {
  unauthorized: 'O acesso de administrador expirou. Recarregue a página para desbloquear de novo.',
  invalid: 'Confira as datas e os horários informados.',
  fixed: 'Um dos prazos já passou. Recarregue a página e ajuste os campos disponíveis.',
  past: 'Escolha horários futuros para os prazos que deseja alterar.',
  order: 'A revelação precisa ser depois do encerramento da votação.',
};

export async function saveOrganizerSchedule(_: ActionState, formData: FormData): Promise<ActionState> {
  const [session, unlock] = await Promise.all([getSessionHash(), getOrganizerUnlockHash()]);
  if (!session || !unlock) return { error: scheduleErrors.unauthorized };

  const ceremony = formData.get('ceremonyDate');
  const close = formData.get('closeAt');
  const reveal = formData.get('revealAt');
  if (!isCalendarDate(ceremony) || (close !== null && !isScheduleInput(close))
    || (reveal !== null && !isScheduleInput(reveal))) {
    return { error: scheduleErrors.invalid };
  }

  try {
    const result = await callAwards('awards_update_schedule', {
      p_session_hash: session,
      p_unlock_hash: unlock,
      p_ceremony_date: ceremony,
      p_close_local: close,
      p_reveal_local: reveal,
    });
    if (result !== 'ok') return { error: scheduleErrors[result] };
  } catch {
    return { error: 'Não foi possível salvar as datas. Tente novamente.' };
  }

  revalidatePath(organizerPath);
  revalidatePath('/awards');
  revalidatePath('/');
  return { ok: true };
}

export async function deleteOrganizerTheme(_: ActionState, formData: FormData): Promise<ActionState> {
  const [session, unlock] = await Promise.all([getSessionHash(), getOrganizerUnlockHash()]);
  if (!session || !unlock) return { error: 'O acesso de administrador expirou. Desbloqueie o painel novamente.' };

  const theme = formData.get('themeId');
  if (typeof theme !== 'string' || !uuid.test(theme)) return { error: 'Tema inválido.' };

  try {
    const result = await callAwards('awards_delete_theme', {
      p_session_hash: session,
      p_unlock_hash: unlock,
      p_theme: theme,
    });
    if (result === 'unauthorized') return { error: 'O acesso de administrador expirou. Desbloqueie o painel novamente.' };
    if (result === 'closed') return { error: 'A exclusão só está disponível enquanto a votação estiver aberta.' };
    if (result === 'not_found') return { error: 'Esse tema já não está disponível. Atualize o painel.' };
    if (result !== 'ok') return { error: 'Não foi possível excluir o tema. Tente novamente.' };
  } catch {
    return { error: 'Não foi possível excluir o tema. Tente novamente.' };
  }

  revalidatePath(organizerPath);
  revalidatePath('/awards');
  return { ok: true };
}
