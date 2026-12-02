import 'server-only';

import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { sessionDigest } from '@/lib/digests';

export const organizerPath = '/awards/admin';
export const organizerPreviewPath = organizerPath + '/simulacao';
export const organizerCookie = 'littlehouse_organizer';
export const organizerLifetime = 15 * 60;

const keyPattern = /^[a-f0-9]{64}$/i;

export function verifyOrganizerKey(input: FormDataEntryValue | null) {
  const secret = process.env.AWARDS_ADMIN_KEY?.trim();
  if (!secret || !keyPattern.test(secret) || typeof input !== 'string') return false;

  const key = input.trim();
  return keyPattern.test(key) && timingSafeEqual(Buffer.from(secret, 'hex'), Buffer.from(key, 'hex'));
}

export async function getOrganizerUnlockHash() {
  const token = (await cookies()).get(organizerCookie)?.value;
  return token && /^[a-zA-Z0-9_-]{43}$/.test(token) ? sessionDigest(token) : null;
}
