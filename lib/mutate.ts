import 'server-only';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionHash, sessionCookie } from '@/lib/backend';
import type { ActionState } from '@/lib/types';

export const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function readField(formData: FormData, field: string) {
  const value = formData.get(field);
  return typeof value === 'string' ? value.trim() : '';
}

export async function mutate(
  action: (sessionHash: string) => Promise<string>,
  invalid: string,
  errors: Record<string, string>,
  paths: string[],
): Promise<ActionState> {
  const sessionHash = await getSessionHash();
  if (!sessionHash) redirect('/');

  let result: string;
  try {
    result = await action(sessionHash);
  } catch {
    return { error: 'O site está temporariamente indisponível. Tente novamente.' };
  }

  if (result === 'unauthorized') {
    (await cookies()).delete(sessionCookie);
    redirect('/');
  }
  for (const path of paths) revalidatePath(path);
  if (result === 'ok') return { ok: true };
  return { error: errors[result] ?? invalid };
}
