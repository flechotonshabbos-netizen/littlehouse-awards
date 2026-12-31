'use client';

import { useMemo } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutCubic, pt } from '@/lib/cinema-math';
import { emojiColors, queridoBoardTimeline } from '@/lib/cinema-social';
import { queridometroOptions } from '@/lib/types';

// Quadro geral: todo mundo, com a barra empilhada dos 8 emojis recebidos.
export function QueridoBoardScene() {
  const { p, data, audio, fx } = useScene();
  const line = useMemo(() => queridoBoardTimeline(data), [data]);
  const max = Math.max(1, ...line.board.map((row) => row.total));
  const doneAt = line.tileAt(line.board.length) + 0.8;

  useCues([
    { at: 0.1, run: () => { audio.whoosh(0.6, false, 0.35); fx.shockwave(0.5, 0.2); } },
    ...line.board.map((_, index) => ({ at: line.tileAt(index), run: () => audio.tick(0, 0.1) })),
    { at: doneAt, run: () => { audio.chime([0, 4, 7, 12], 0, 0.16); audio.sparkle(12); fx.confetti(90, true); } },
  ]);

  return (
    <div className="cin-scene cin-qb">
      <SceneTitle kicker="Queridômetro" title="O quadro completo" settleAt={line.titleEnd - 0.2} />
      <ol className="cin-qb-grid">
        {line.board.map((row, index) => {
          const at = line.tileAt(index);
          const enter = p(at, 0.55, easeOutBack);
          const grow = p(at + 0.2, 1, easeOutCubic);
          return (
            <li key={row.id} style={{ opacity: enter, transform: `translateY(${u((1 - enter) * 4)}) rotateX(${(1 - enter) * 70}deg)` }}>
              <span className="cin-pos">{index + 1}º</span>
              <GuestAvatar name={row.name} photoId={row.photoId} compact />
              <div className="cin-qb-body">
                <strong>{row.name}</strong>
                <span className="cin-qb-stack" style={{ width: (row.total / max) * 100 + '%' }}>
                  {queridometroOptions.map(({ id }) => {
                    const value = row.counts[id] ?? 0;
                    return value ? <i key={id} style={{ flexGrow: value * grow + 0.0001, background: emojiColors[id] }} /> : null;
                  })}
                </span>
                <span className="cin-qb-counts">
                  {queridometroOptions.filter(({ id }) => row.counts[id]).map(({ id, emoji }) => `${emoji}${pt(row.counts[id] ?? 0)}`).join(' ')}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="cin-qb-legend" style={{ opacity: p(doneAt, 0.6) }}>
        {queridometroOptions.map(({ id, emoji, label }) => (
          <span key={id}><i style={{ background: emojiColors[id] }} />{emoji} {label}</span>
        ))}
      </p>
    </div>
  );
}
