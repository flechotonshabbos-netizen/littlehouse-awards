'use server';

import { callAwards, getSessionHash } from '@/lib/backend';

export async function markTutorialSeen() {
  const session = await getSessionHash();
  return session ? callAwards('awards_mark_tutorial_seen', { p_session_hash: session }).catch(() => false) : false;
}
