'use client';

import { Hand } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { GuestSlapQueue } from '@/lib/guest-slap-queue';
import { formatSlapCount } from '@/lib/guest-slaps';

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

export function GuestSlapControl({ viewerId, guestId, name, count }: {
  viewerId: string; guestId: string; name: string; count: number;
}) {
  const { queue, snapshot } = useSlaps();
  const icon = useRef<SVGSVGElement>(null);
  const animation = useRef<Animation | null>(null);
  const pending = (snapshot.pending.find((tap) => tap.guestId === guestId)?.count ?? 0)
    + (snapshot.active?.batch.taps.find((tap) => tap.guestId === guestId)?.count ?? 0);

  function slap() {
    queue.enqueue(viewerId, guestId);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animation.current?.cancel();
    animation.current = icon.current?.animate([
      { transform: 'rotate(-20deg) scale(1.25)', color: 'var(--gold-bright)' },
      { transform: 'rotate(12deg) scale(.9)' },
      { transform: 'none' },
    ], { duration: 260, easing: 'ease-out' }) ?? null;
  }

  return (
    <div className="guest-slap">
      <button className="button button-outline" type="button" aria-label={'Dar tapa em ' + name} onClick={slap}>
        <Hand ref={icon} size={17} aria-hidden="true" /> Dar tapa
      </button>
      <div className="guest-slap-count">
        <span>{formatSlapCount(Math.max(count, snapshot.confirmed[guestId] ?? 0))}</span>
        {pending > 0 && <span className="guest-slap-pending">{pending.toLocaleString('pt-BR')} na fila</span>}
      </div>
    </div>
  );
}
