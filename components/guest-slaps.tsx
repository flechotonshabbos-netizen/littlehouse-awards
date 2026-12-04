'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { GuestSlapQueue } from '@/lib/guest-slap-queue';
import { formatActionCount, guestActions } from '@/lib/guest-slaps';
import type { GuestAction } from '@/lib/guest-slaps';

const SlapContext = createContext<GuestSlapQueue | null>(null);

export function GuestSlapProvider({ children }: { children: ReactNode }) {
  const [queue] = useState(() => new GuestSlapQueue());
  useEffect(() => queue.start(), [queue]);
  return <SlapContext.Provider value={queue}>{children}</SlapContext.Provider>;
}

function useSlaps() {
  const queue = useContext(SlapContext);
  if (!queue) throw new Error('A fila de tapas precisa do contexto da premiação.');
  return { queue, snapshot: useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getServerSnapshot) };
}

export function GuestSlapStatus({ viewerId }: { viewerId: string }) {
  const { queue, snapshot } = useSlaps();
  useEffect(() => queue.setViewer(viewerId), [queue, viewerId]);
  return <p className="guest-slap-status muted" role="status">{snapshot.message}</p>;
}

export function GuestSlapControl({ viewerId, guestId, name, counts }: {
  viewerId: string; guestId: string; name: string; counts: Partial<Record<GuestAction, number>>;
}) {
  const { queue, snapshot } = useSlaps();

  return (
    <div className="guest-actions">
      {guestActions.map(({ id, emoji, verb }) => {
        const pending = (snapshot.pending.find((tap) => tap.guestId === guestId && tap.action === id)?.count ?? 0)
          + (snapshot.active?.batch.taps.find((tap) => tap.guestId === guestId && tap.action === id)?.count ?? 0);
        const total = Math.max(counts[id] ?? 0, snapshot.confirmed[guestId + ':' + id] ?? 0);
        return (
          <div className="guest-action" key={id}>
            <button className="button button-outline" type="button" aria-label={verb + ' em ' + name}
              onClick={(event) => {
                queue.enqueue(viewerId, guestId, id);
                if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                event.currentTarget.querySelector('.guest-action-emoji')?.animate([
                  { transform: 'rotate(-20deg) scale(1.45)' },
                  { transform: 'rotate(12deg) scale(.9)' },
                  { transform: 'none' },
                ], { duration: 260, easing: 'ease-out' });
              }}>
              <span className="guest-action-emoji" aria-hidden="true">{emoji}</span>
              <span className="guest-action-label">{verb}</span>
            </button>
            <div className="guest-slap-count">
              <span>{formatActionCount(id, total)}</span>
              {pending > 0 && <span className="guest-slap-pending">{pending.toLocaleString('pt-BR')} na fila</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
