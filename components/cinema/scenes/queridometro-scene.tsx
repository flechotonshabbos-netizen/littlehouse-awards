'use client';

import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutExpo } from '@/lib/cinema-math';
import { queridometroTimeline } from '@/lib/cinema-timeline';
import { queridometroOptions } from '@/lib/types';
import type { QueridometroEmoji } from '@/lib/types';

const trophies: { id: QueridometroEmoji; title: string }[] = [
  { id: 'snake', title: 'Mais cobras' },
  { id: 'bomb', title: 'Mais bombas' },
  { id: 'plant', title: 'Mais plantas' },
];
const emojiOf = (id: QueridometroEmoji) => queridometroOptions.find((option) => option.id === id)!.emoji;

export function QueridometroScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = queridometroTimeline(data);
  const top = line.ranked.slice(0, line.topCount);
  const topStart = (rank: number) => line.titleEnd + (top.length - 1 - rank) * line.per;
  const awards = trophies.flatMap((trophy) => {
    const winner = [...data.queridometro].sort((a, b) => (b.counts[trophy.id] ?? 0) - (a.counts[trophy.id] ?? 0))[0];
    return winner && (winner.counts[trophy.id] ?? 0) > 0 ? [{ ...trophy, winner, total: winner.counts[trophy.id] ?? 0 }] : [];
  });
  const awardAt = (order: number) => line.awardsStart + order * 2.6;
  const awardIndex = Math.min(awards.length - 1, Math.max(0, Math.floor((t - line.awardsStart) / 2.6)));
  const inAwards = t >= line.awardsStart && awards.length > 0;

  useCues([
    { at: 0.1, run: () => { audio.impact(1); audio.chime([0, 4, 7, 12], 0.1); fx.emojiRain(['❤️', '💖', '💘', '😍'], 36); fx.shake(0.6); } },
    ...top.map((_, rank) => ({
      at: topStart(rank),
      run: () => {
        audio.whoosh(0.5, true, 0.3);
        if (rank === 0) {
          audio.riser(1); audio.fanfare(); fx.confetti(90, true); fx.emojiRain(['❤️', '💖'], 40);
        }
      },
    })),
    ...top.map((_, rank) => ({
      at: topStart(rank) + 0.5,
      run: () => { audio.impact(rank === 0 ? 1.3 : 0.8); fx.burst(0.5, 0.52, rank === 0 ? 140 : 70, 1); fx.shake(rank === 0 ? 1.2 : 0.6); },
    })),
    ...awards.map((award, order) => ({
      at: awardAt(order),
      run: () => {
        audio.pop(order * 2); audio.impact(0.8); audio.sparkle(8);
        fx.emojiRain([emojiOf(award.id)], 22); fx.shockwave(0.5, 0.5);
      },
    })),
  ]);

  return (
    <div className="cin-scene cin-querido">
      <SceneTitle kicker="Queridômetro" title="Quem a casa mais ama" settleAt={line.titleEnd - 0.3} />
      {!inAwards && (
        <div className="cin-querido-top">
          {top.map((guest, rank) => {
            const at = topStart(rank);
            const enter = p(at, 0.7, easeOutBack);
            const count = p(at + 0.3, 1.2, easeOutExpo);
            const visible = t >= at;
            const current = t >= at && (rank === 0 || t < topStart(rank - 1));
            if (!visible || !current) return null;
            const received = queridometroOptions.filter(({ id }) => guest.counts[id]);
            return (
              <div key={guest.id} className="cin-querido-card" style={{ opacity: enter, transform: `scale(${0.6 + enter * 0.4}) translateY(${u((1 - enter) * 6)})` }}>
                <span className="cin-querido-rank">{rank + 1}º lugar</span>
                <GuestAvatar name={guest.name} photoId={guest.photoId} />
                <strong>{guest.name}</strong>
                <span className="cin-querido-hearts">❤️ {Math.round((guest.counts.heart ?? 0) * count)}</span>
                <span className="cin-querido-others">
                  {received.filter(({ id }) => id !== 'heart').map(({ id, emoji }) => `${emoji} ${guest.counts[id]}`).join('  ')}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {inAwards && awards[awardIndex] && (() => {
        const award = awards[awardIndex];
        const at = awardAt(awardIndex);
        const enter = p(at, 0.6, easeOutBack);
        return (
          <div key={award.id} className="cin-querido-card cin-querido-award" style={{ opacity: enter, transform: `scale(${0.6 + enter * 0.4})` }}>
            <span className="cin-querido-rank">{award.title}</span>
            <span className="cin-querido-big">{emojiOf(award.id)}</span>
            <GuestAvatar name={award.winner.name} photoId={award.winner.photoId} />
            <strong>{award.winner.name}</strong>
            <span className="cin-querido-hearts">{Math.round(award.total * p(at + 0.3, 1, easeOutExpo))} {award.total === 1 ? 'voto' : 'votos'}</span>
          </div>
        );
      })()}
    </div>
  );
}
