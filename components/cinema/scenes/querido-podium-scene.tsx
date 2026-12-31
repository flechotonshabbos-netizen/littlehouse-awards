'use client';

import { useMemo } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutElastic, easeOutExpo, pt } from '@/lib/cinema-math';
import { queridoPodiumTimeline } from '@/lib/cinema-social';

const signed = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + pt(Math.abs(value));

// Pódio dos mais amados (3º → 1º) e o saldo final: mais amado × mais odiado.
export function QueridoPodiumScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = useMemo(() => queridoPodiumTimeline(data), [data]);
  const { hearts, balance } = line.stats;
  const inBalance = balance && t >= line.balanceAt;

  useCues([
    { at: 0.1, run: () => { audio.impact(0.9); audio.chime([0, 4, 7, 12], 0, 0.14); fx.emojiRain(['❤️', '💖'], 24); } },
    ...hearts.flatMap((_, rank) => [
      { at: line.revealAt(rank) - 0.7, run: () => { audio.duck(rank === 0 ? 4.5 : 2.6); audio.heartbeat(0.7); } },
      { at: line.revealAt(rank), run: () => {
        audio.impact(rank === 0 ? 1.5 : 0.9); fx.shake(rank === 0 ? 1.3 : 0.6);
        const x = rank === 0 ? 0.5 : rank === 1 ? 0.28 : 0.72;
        fx.emojiBurst(x, 0.5, ['❤️', '💖', '💘'], rank === 0 ? 30 : 14, rank === 0 ? 1.3 : 0.9);
        if (rank === 0) {
          audio.fanfare(); audio.applause(3.5);
          fx.flash(0.8); fx.fireworksShow(6, 260, true); fx.confetti(160, true);
        }
      } },
    ]),
    ...(balance ? [
      { at: line.balanceAt + 0.1, run: () => { audio.duck(4.8); audio.whoosh(0.6, false, 0.4); fx.shockwave(0.5, 0.5, '#ffffff'); } },
      { at: line.balanceAt + 1.2, run: () => { audio.impact(1); audio.sparkle(10); fx.emojiBurst(0.27, 0.5, ['❤️', '😍'], 16); } },
      { at: line.balanceAt + 2.4, run: () => { audio.explosion(); fx.emojiBurst(0.73, 0.5, ['💣', '🐍', '💔'], 16); fx.shake(1); } },
    ] : []),
  ]);

  return (
    <div className="cin-scene cin-qp">
      <SceneTitle kicker="Queridômetro" title={inBalance ? 'O saldo da casa' : 'Os mais amados'} settleAt={line.titleEnd - 0.2} />
      {!inBalance && (
        <div className="cin-qp-podium">
          {hearts.map((guest, rank) => {
            const at = line.revealAt(rank);
            const enter = p(at, 0.8, easeOutElastic);
            const roll = p(at + 0.1, 1.2, easeOutExpo);
            const beat = 1 + Math.max(0, Math.sin((t - at) * 7)) * 0.05 * (t > at ? 1 : 0);
            return (
              <div key={guest.id} className={'cin-qp-place cin-qp-place-' + (rank + 1)} style={{
                opacity: t >= at - 0.05 ? 1 : 0,
                transform: `translateY(${u((1 - enter) * 30)}) scale(${beat})`,
              }}>
                <span className="cin-qp-heart" aria-hidden="true">❤️</span>
                <GuestAvatar name={guest.name} photoId={guest.photoId} />
                <strong>{guest.name}</strong>
                <span className="cin-qp-count">❤️ {pt(Math.round(guest.value * roll))}</span>
                <span className="cin-qp-rank">{rank + 1}º</span>
              </div>
            );
          })}
        </div>
      )}
      {inBalance && balance && (
        <div className="cin-qp-balance">
          {[{ side: 'loved', row: balance.loved, at: line.balanceAt + 1.2, label: 'Mais amado' },
            { side: 'hated', row: balance.hated, at: line.balanceAt + 2.4, label: 'Mais odiado' }].map(({ side, row, at, label }) => {
            const enter = p(at, 0.7, easeOutBack);
            const roll = p(at + 0.1, 1.3, easeOutExpo);
            return (
              <div key={side} className={'cin-qp-side cin-qp-' + side} style={{
                opacity: enter, transform: `translateX(${u((1 - enter) * (side === 'loved' ? -25 : 25))}) scale(${0.7 + enter * 0.3})`,
              }}>
                <span className="cin-querido-rank">{label}</span>
                <GuestAvatar name={row.name} photoId={row.photoId} />
                <strong>{row.name}</strong>
                <b className="cin-qp-net">{signed(Math.round(row.net * roll))}</b>
                <span className="cin-small">❤️ {pt(row.love)} · negativos {pt(row.hate)}</span>
              </div>
            );
          })}
          <span className="cin-vs" style={{ opacity: p(line.balanceAt + 0.4, 0.4), transform: `scale(${0.5 + p(line.balanceAt + 0.4, 0.6, easeOutBack) * 0.5})` }}>×</span>
        </div>
      )}
    </div>
  );
}
