'use client';

import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { clamp01, easeOutBack, easeOutCubic, easeOutElastic } from '@/lib/cinema-math';
import { duelsTimeline } from '@/lib/cinema-timeline';
import { duelShare } from '@/lib/duels';

export function DuelsScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = duelsTimeline(data);
  const index = Math.min(data.duels.length - 1, Math.max(0, Math.floor((t - line.intro) / line.perDuel)));
  const local = t - line.intro - index * line.perDuel;
  const duel = data.duels[index];

  useCues([
    { at: 0.1, run: () => { audio.impact(1.2); audio.whoosh(0.6, true, 0.4); fx.shockwave(0.5, 0.4, '#f4ce85', true); fx.shake(1.2); } },
    ...data.duels.flatMap((entry, order) => {
      const at = line.intro + order * line.perDuel;
      const total = entry.a.votes + entry.b.votes;
      return [
        { at: at + 0.35, run: () => { audio.whoosh(0.5, true, 0.35); } },
        { at: at + 1.3, run: () => { audio.impact(1.4); fx.shockwave(0.5, 0.45, '#ffffff', true); fx.shake(1.3); fx.flash(0.6); } },
        { at: at + 2.2, run: () => audio.duck(3.6) },
        { at: at + 2.4, run: () => { for (let step = 0; step < 10; step += 1) window.setTimeout(() => audio.tick(0, 0.1), step * 110); } },
        ...(total ? [{ at: at + 4.1, run: () => {
          audio.pop(0);
          window.setTimeout(() => { audio.fanfare(); audio.applause(2.4); fx.confetti(80, true); fx.burst(0.5, 0.5, 100, 1.2); fx.shake(1); }, 450);
        } }] : []),
      ];
    }),
  ]);

  if (t < line.intro) {
    return (
      <div className="cin-scene cin-duels">
        <SceneTitle kicker="Duelos" title="Hora de duelar" settleAt={line.intro - 0.3} />
      </div>
    );
  }

  const total = duel.a.votes + duel.b.votes;
  const shareA = duelShare(duel.a.votes, total);
  const shareB = total ? 100 - shareA : 0;
  const winner = duel.a.votes === duel.b.votes ? null : duel.a.votes > duel.b.votes ? 'a' : 'b';
  const base = line.intro + index * line.perDuel;
  const sides = p(base + 0.3, 0.8, easeOutBack);
  const vs = p(base + 1.3, 0.8, easeOutElastic);
  const bars = p(base + 2.4, 1.4, easeOutCubic);
  const verdict = local > 4.3;
  const fade = Math.min(p(base, 0.4), 1 - clamp01((local - (line.perDuel - 0.4)) / 0.4));

  return (
    <div className="cin-scene cin-duels">
      <div className="cin-duel" style={{ opacity: fade }}>
        <p className="cin-kicker">Duelo {index + 1} de {data.duels.length}{duel.closed ? '' : ' · placar atual'}</p>
        <h2 className="cin-duel-title">{duel.title}</h2>
        <div className="cin-duel-arena">
          {(['a', 'b'] as const).map((side) => {
            const info = duel[side];
            const share = side === 'a' ? shareA : shareB;
            const won = verdict && winner === side;
            const lost = verdict && winner !== null && winner !== side;
            return (
              <div key={side} className={'cin-duel-side' + (won ? ' cin-winner' : '')} style={{
                opacity: sides * (lost ? 0.4 : 1),
                transform: `translateX(${u((1 - sides) * (side === 'a' ? -30 : 30))}) scale(${won ? 1.05 : lost ? 0.93 : 1})`,
              }}>
                <GuestAvatar name={info.label} photoId={info.photoId} />
                <strong>{info.label}</strong>
                <span className="cin-duel-share">{Math.round(share * bars)}%</span>
                <span className="cin-bar cin-bar-tall"><i style={{ width: share * bars + '%' }} /></span>
                <span className="cin-small">{Math.round(info.votes * bars)} {info.votes === 1 ? 'voto' : 'votos'}</span>
                {won && <span className="cin-badge">Vencedor</span>}
              </div>
            );
          })}
          <span className="cin-vs" style={{ opacity: vs > 0 ? 1 : 0, transform: `scale(${vs * 1.2}) rotate(${(1 - vs) * -30}deg)` }}>VS</span>
        </div>
        {verdict && !winner && <p className="cin-hint">{total ? 'Empate!' : 'Ninguém votou neste duelo.'}</p>}
      </div>
    </div>
  );
}
