import { guestIdPattern } from '@/lib/guest-photos';
import { guestSlapsPath, isGuestAction, readGuestSlapBatch, slapBatchSize, slapIntervalMs, slapMaxRecipients } from '@/lib/guest-slaps';
import type { GuestAction, GuestSlapBatch, GuestSlapCount } from '@/lib/guest-slaps';

type ActiveBatch = { batch: GuestSlapBatch; startedAt: number };
type SavedQueue = { pending: GuestSlapCount[]; active: ActiveBatch | null; nextAt: number };
type QueueSnapshot = SavedQueue & { confirmed: Record<string, number>; message: string };

const emptySnapshot: QueueSnapshot = { pending: [], active: null, nextAt: 0, confirmed: {}, message: '' };
const retryLifetimeMs = 24 * 60 * 60 * 1000;
const offlineMessage = 'As ações estão na fila. O envio será retomado quando a conexão voltar.';
const retryMessage = 'As ações estão na fila. Tentando enviar novamente.';

function readQueue(key: string, viewerId: string): SavedQueue {
  try {
    const saved: SavedQueue = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (saved && Array.isArray(saved.pending) && Number.isFinite(saved.nextAt)) {
      const pending = saved.pending.map((tap) => ({ ...tap, action: tap?.action ?? 'slap' }))
        .filter((tap) => typeof tap.guestId === 'string' && guestIdPattern.test(tap.guestId) && isGuestAction(tap.action)
          && tap.guestId !== viewerId && Number.isSafeInteger(tap.count) && tap.count > 0);
      const active = saved.active && readGuestSlapBatch(saved.active.batch) && saved.active.batch.viewerId === viewerId
        && Number.isFinite(saved.active.startedAt) ? saved.active : null;
      return { pending, active, nextAt: saved.nextAt };
    }
  } catch {
    // This tab can keep sending in memory when browser storage is unavailable.
  }
  return emptySnapshot;
}

function takeBatch(pending: GuestSlapCount[]) {
  const taps: GuestSlapCount[] = [];
  const remaining: GuestSlapCount[] = [];
  let budget = slapBatchSize;
  let overflow: GuestSlapCount | undefined;
  for (const tap of pending) {
    if (!budget || taps.length === slapMaxRecipients) {
      remaining.push(tap);
      continue;
    }
    const count = Math.min(budget, tap.count);
    taps.push({ guestId: tap.guestId, action: tap.action, count });
    budget -= count;
    if (tap.count > count) overflow = { guestId: tap.guestId, action: tap.action, count: tap.count - count };
  }
  // Move a partially drained recipient behind those that are still waiting.
  if (overflow) remaining.push(overflow);
  return { taps, remaining };
}

function retryAfterMs(header: string | null) {
  if (!header) return 0;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  return Math.max(0, Date.parse(header) - Date.now()) || 0;
}

export class GuestSlapQueue {
  private snapshot = emptySnapshot;
  private listeners = new Set<() => void>();
  private viewerId = '';
  private timer: number | undefined;
  private running = false;
  private busy = false;
  private blocked = false;
  private failures = 0;

  getSnapshot = () => this.snapshot;
  getServerSnapshot = () => emptySnapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  start() {
    this.running = true;
    window.addEventListener('online', this.schedule);
    window.addEventListener('offline', this.schedule);
    this.schedule();
    return () => {
      this.running = false;
      window.clearTimeout(this.timer);
      window.removeEventListener('online', this.schedule);
      window.removeEventListener('offline', this.schedule);
    };
  }

  setViewer(viewerId: string) {
    if (this.viewerId === viewerId) return;
    this.viewerId = viewerId;
    this.blocked = false;
    this.failures = 0;
    this.change({ ...emptySnapshot, ...readQueue(this.storageKey, viewerId) });
    this.schedule();
  }

  enqueue(viewerId: string, guestId: string, action: GuestAction = 'slap') {
    this.setViewer(viewerId);
    if (this.blocked || guestId === viewerId) return;
    const { pending, active, nextAt } = this.snapshot;
    const previous = pending.find((tap) => tap.guestId === guestId && tap.action === action);
    const updated = previous
      ? pending.map((tap) => tap === previous ? { ...tap, count: tap.count + 1 } : tap)
      : [...pending, { guestId, action, count: 1 }];
    this.change({ pending: updated, nextAt: !active && !pending.length ? Math.max(nextAt, Date.now() + slapIntervalMs) : nextAt });
    this.schedule();
  }

  private get storageKey() {
    return 'littlehouse-slap-queue:' + this.viewerId;
  }

  private change(next: Partial<QueueSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    if (this.viewerId) {
      const { pending, active, nextAt } = this.snapshot;
      try {
        if (pending.length || active || nextAt > Date.now()) {
          sessionStorage.setItem(this.storageKey, JSON.stringify({ pending, active, nextAt }));
        } else {
          sessionStorage.removeItem(this.storageKey);
        }
      } catch {
        // Keep the queue usable without browser storage.
      }
    }
    this.listeners.forEach((listener) => listener());
  }

  private schedule = () => {
    window.clearTimeout(this.timer);
    const { active, pending, nextAt, message } = this.snapshot;
    if (!this.running || this.busy || this.blocked || (!active && !pending.length)) return;
    if (!navigator.onLine) {
      if (message !== offlineMessage) this.change({ message: offlineMessage });
      return;
    }
    if (message === offlineMessage) this.change({ message: '' });
    this.timer = window.setTimeout(() => void this.send(), Math.max(0, nextAt - Date.now()));
  };

  private retry(wait = 0) {
    this.failures += 1;
    const backoff = Math.min(30_000, slapIntervalMs * 2 ** (this.failures - 1));
    this.change({ nextAt: Date.now() + Math.max(backoff, wait), message: navigator.onLine ? retryMessage : offlineMessage });
  }

  private async send() {
    const { active, pending, nextAt } = this.snapshot;
    if (this.busy || this.blocked || !this.running || !navigator.onLine || nextAt > Date.now()) {
      this.schedule();
      return;
    }
    if (active && Date.now() - active.startedAt > retryLifetimeMs) {
      this.change({ active: null, message: 'O lote antigo já não pode ser confirmado.' });
      this.schedule();
      return;
    }
    const viewerId = this.viewerId;
    let current = active;
    if (!current) {
      const { taps, remaining } = takeBatch(pending);
      if (!taps.length) return;
      current = { batch: { batchId: crypto.randomUUID(), viewerId, taps }, startedAt: Date.now() };
      this.change({ active: current, pending: remaining });
    }

    this.busy = true;
    this.change({ nextAt: Date.now() + slapIntervalMs });
    try {
      const response = await fetch(guestSlapsPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current.batch),
        signal: AbortSignal.timeout(15_000),
      });
      if (this.viewerId !== viewerId) return;
      if (response.ok) {
        const { totals }: { totals: GuestSlapCount[] } = await response.json();
        if (this.viewerId !== viewerId) return;
        const confirmed = { ...this.snapshot.confirmed };
        for (const { guestId, action, count } of totals) {
          const key = guestId + ':' + action;
          confirmed[key] = Math.max(count, confirmed[key] ?? 0);
        }
        this.failures = 0;
        this.change({ active: null, confirmed, nextAt: Date.now() + slapIntervalMs, message: '' });
      } else if (response.status === 429) {
        const wait = retryAfterMs(response.headers.get('Retry-After')) || 60_000;
        this.change({ nextAt: Math.max(this.snapshot.nextAt, Date.now() + wait) });
      } else if (response.status === 401) {
        this.blocked = true;
        this.change({ message: 'Entre novamente com seu convite para retomar as ações da fila.' });
      } else if (response.status >= 500) {
        this.retry();
      } else {
        this.change({ active: null, message: 'Não foi possível enviar um dos lotes de ações.' });
      }
    } catch {
      if (this.viewerId === viewerId) this.retry();
    } finally {
      this.busy = false;
      this.schedule();
    }
  }
}
