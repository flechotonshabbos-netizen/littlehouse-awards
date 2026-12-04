import { guestIdPattern, guestsPath } from '@/lib/guest-photos';

export const guestSlapsPath = guestsPath + '/tapas';
export const slapBatchSize = 20;
export const slapMaxRecipients = 16;
export const slapIntervalMs = 3_000;

export type GuestSlapCount = { guestId: string; count: number };
export type GuestSlapBatch = { batchId: string; viewerId: string; taps: GuestSlapCount[] };
export type GuestSlapResult =
  | { status: 'ok' | 'duplicate'; totals: GuestSlapCount[] }
  | { status: 'limited'; retryAfterMs: number }
  | { status: 'invalid' | 'unauthorized' };

export function readGuestSlapBatch(value: unknown): GuestSlapBatch | null {
  if (!value || typeof value !== 'object') return null;
  const { batchId, viewerId, taps } = value as Partial<GuestSlapBatch>;
  if (typeof batchId !== 'string' || !guestIdPattern.test(batchId)
    || typeof viewerId !== 'string' || !guestIdPattern.test(viewerId)
    || !Array.isArray(taps) || taps.length < 1 || taps.length > slapMaxRecipients) return null;

  let total = 0;
  const recipients = new Set<string>([viewerId.toLowerCase()]);
  for (const tap of taps) {
    if (!tap || typeof tap.guestId !== 'string' || !guestIdPattern.test(tap.guestId)
      || !Number.isInteger(tap.count) || tap.count < 1 || tap.count > slapBatchSize) return null;
    const id = tap.guestId.toLowerCase();
    if (recipients.has(id)) return null;
    recipients.add(id);
    total += tap.count;
  }
  if (total > slapBatchSize) return null;

  return { batchId, viewerId, taps: taps.map(({ guestId, count }) => ({ guestId: guestId.toLowerCase(), count })) };
}

export function formatSlapCount(count: number) {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? 'tapa' : 'tapas'}`;
}
