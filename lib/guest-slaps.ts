import { guestIdPattern, guestsPath } from '@/lib/guest-photos';

export const guestSlapsPath = guestsPath + '/tapas';
export const slapBatchSize = 20;
export const slapMaxRecipients = 20;
export const slapIntervalMs = 3_000;

export const guestActions = [
  { id: 'slap', emoji: '🖐️', verb: 'Dar tapa', one: 'tapa', many: 'tapas' },
  { id: 'finger', emoji: '🖕', verb: 'Dedo do meio', one: 'dedo do meio', many: 'dedos do meio' },
  { id: 'kiss', emoji: '💋', verb: 'Mandar beijo', one: 'beijo', many: 'beijos' },
  { id: 'kick', emoji: '🦶', verb: 'Dar chute', one: 'chute', many: 'chutes' },
  { id: 'hug', emoji: '🫂', verb: 'Dar abraço', one: 'abraço', many: 'abraços' },
] as const;

export type GuestAction = typeof guestActions[number]['id'];
const actionIds: readonly string[] = guestActions.map(({ id }) => id);

export type GuestSlapCount = { guestId: string; action: GuestAction; count: number };
export type GuestSlapBatch = { batchId: string; viewerId: string; taps: GuestSlapCount[] };
export type GuestSlapResult =
  | { status: 'ok' | 'duplicate'; totals: GuestSlapCount[] }
  | { status: 'limited'; retryAfterMs: number }
  | { status: 'invalid' | 'unauthorized' };

export function isGuestAction(value: unknown): value is GuestAction {
  return typeof value === 'string' && actionIds.includes(value);
}

export function readGuestSlapBatch(value: unknown): GuestSlapBatch | null {
  if (!value || typeof value !== 'object') return null;
  const { batchId, viewerId, taps } = value as Partial<GuestSlapBatch>;
  if (typeof batchId !== 'string' || !guestIdPattern.test(batchId)
    || typeof viewerId !== 'string' || !guestIdPattern.test(viewerId)
    || !Array.isArray(taps) || taps.length < 1 || taps.length > slapMaxRecipients) return null;

  let total = 0;
  const seen = new Set<string>();
  for (const tap of taps) {
    const action = tap?.action ?? 'slap';
    if (!tap || typeof tap.guestId !== 'string' || !guestIdPattern.test(tap.guestId) || !isGuestAction(action)
      || !Number.isInteger(tap.count) || tap.count < 1 || tap.count > slapBatchSize) return null;
    const id = tap.guestId.toLowerCase();
    if (id === viewerId.toLowerCase() || seen.has(id + ':' + action)) return null;
    seen.add(id + ':' + action);
    total += tap.count;
  }
  if (total > slapBatchSize) return null;

  return {
    batchId, viewerId,
    taps: taps.map(({ guestId, action, count }) => ({ guestId: guestId.toLowerCase(), action: action ?? 'slap', count })),
  };
}

export function formatActionCount(action: GuestAction, count: number) {
  const { one, many } = guestActions.find(({ id }) => id === action)!;
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
}

export function formatSlapCount(count: number) {
  return formatActionCount('slap', count);
}
