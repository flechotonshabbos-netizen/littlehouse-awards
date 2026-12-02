'use server';

import { redirect } from 'next/navigation';
import { resultsPath } from '@/lib/awards-paths';
import { getSessionHash } from '@/lib/backend';

export async function simulateResults() {
  if (!await getSessionHash()) redirect('/');
  redirect(resultsPath + '?simular=1');
}
