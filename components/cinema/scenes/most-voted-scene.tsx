'use client';

import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutCubic } from '@/lib/cinema-math';
import { mostVotedTimeline } from '@/lib/cinema-timeline';

export function MostVotedScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = mostVotedTimeline(data);
  const { rows } = line;
  const max = Math.max(1, ...rows.map((row) => row.votes));
  const half = Math.ceil(rows.length / 2);
  const columns = rows.length > 9 ? [rows.slice(0, half), rows.slice(half)] : [rows];
  const startOf = (index: number) => line.titleEnd + (rows.length - 1 - index) * line.per;
  const leaderAt = startOf(0);

  useCues([
    { at: 0.1, run: () => { audio.impact(1); audio.whoosh(0.6, false, 0.4); fx.shockwave(0.5, 0.2); fx.shake(0.7); } },
    ...rows.map((_, index) => ({
      at: startOf(index),
      run: () => {
        if (index === 0) return;
        audio.tick((rows.length - index) * 0.7, 0.16);
        audio.whoosh(0.35, true, 0.14);
      },
    })),
    ...(rows.length ? [
      { at: leaderAt - 2.2, run: () => audio.riser(2.2) },
      { at: leaderAt + 0.1, run: () => {
        audio.impact(1.6); audio.fanfare(); audio.applause(4);
        fx.shockwave(0.3, 0.3, '#ffe8a8', true); fx.burst(0.3, 0.3, 200, 1.4); fx.flash(0.9); fx.shake(1.6);
        fx.confetti(160, true); fx.fireworksShow(6, 300, true);
      } },
    ] : []),
  ]);

  if (!rows.length) {
    return (
      <div className="cin-scene">
        <SceneTitle kicker="Convidados" title="Os mais votados" />
        <p className="cin-hint">Nenhum voto registrado.</p>
      </div>
    );
  }

  return (
    <div className="cin-scene cin-voted">
      <SceneTitle kicker="Convidados" title="Os mais votados" settleAt={line.titleEnd - 0.2} />
      <div className="cin-voted-grid" style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}>
        {columns.map((column, columnIndex) => (
          <ol key={columnIndex} start={columnIndex ? half + 1 : 1}>
            {column.map((row, rowIndex) => {
              const index = columnIndex * half + rowIndex;
              const start = startOf(index);
              const enter = p(start, 0.5, easeOutBack);
              const grow = p(start + 0.1, line.growth, easeOutCubic);
              const leader = index === 0;
              const glow = leader ? p(leaderAt, 0.6) : 0;
              return (
                <li key={row.id} className={leader ? 'cin-leader' : undefined} style={{
                  opacity: enter, transform: `translateX(${u((1 - enter) * -8)}) scale(${1 + glow * 0.04})`,
                  boxShadow: leader ? `0 0 ${u(glow * 4)} #f4ce8577` : undefined,
                }}>
                  <span className="cin-pos">{row.votes ? row.position + 'º' : '—'}</span>
                  <GuestAvatar name={row.name} photoId={row.photoId} compact />
                  <strong>{row.name}</strong>
                  <span className="cin-bar"><i style={{ width: (row.votes / max) * grow * 100 + '%' }} /></span>
                  <span className="cin-count">{Math.round(row.votes * grow)}</span>
                </li>
              );
            })}
          </ol>
        ))}
      </div>
      {t > leaderAt + 0.4 && (
        <p className="cin-hint cin-hint-low" style={{ opacity: p(leaderAt + 0.4, 0.8) }}>
          {rows[0].name} é o mais votado da casa
        </p>
      )}
    </div>
  );
}
