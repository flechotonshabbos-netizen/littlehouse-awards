'use client';

import { useMemo } from 'react';
import { easeOutBack, easeOutExpo, pt } from '@/lib/cinema-math';
import { useCues, useScene, SceneTitle } from '@/components/cinema/scene-context';

export function StatsScene() {
  const { p, data, audio, fx } = useScene();
  const stats = useMemo(() => [
    { label: 'convidados', value: data.ranking.length, at: 0.9 },
    { label: 'temas votados', value: data.results.length, at: 1.7 },
    { label: 'votos na casa', value: data.results.reduce((sum, theme) => sum + theme.totalVotes, 0), at: 2.5 },
  ], [data]);

  useCues([
    { at: 0.1, run: () => audio.whoosh(0.7, true, 0.4) },
    ...stats.flatMap((stat, index) => [
      { at: stat.at, run: () => audio.pop(index * 3) },
      ...Array.from({ length: 14 }, (_, tick) => ({ at: stat.at + 0.15 + tick * 0.09, run: () => audio.tick(tick * 0.8) })),
      { at: stat.at + 1.6, run: () => { audio.impact(0.7); fx.burst(0.25 + index * 0.25, 0.5, 60, 0.9); fx.shake(0.5); } },
    ]),
    { at: 4.4, run: () => audio.riser(1.6) },
  ]);

  return (
    <div className="cin-scene cin-stats">
      <SceneTitle kicker="Little House Awards" title="A noite em números" />
      <div className="cin-stat-row">
        {stats.map((stat) => {
          const enter = p(stat.at, 0.6, easeOutBack);
          const count = p(stat.at + 0.15, 1.5, easeOutExpo);
          return (
            <div key={stat.label} className="cin-stat" style={{ opacity: enter, transform: `scale(${0.6 + enter * 0.4})` }}>
              <strong>{pt(Math.round(stat.value * count))}</strong>
              <span>{stat.label}</span>
            </div>
          );
        })}
      </div>
      <p className="cin-hint" style={{ opacity: p(4.4, 0.6) }}>Preparados?</p>
    </div>
  );
}
