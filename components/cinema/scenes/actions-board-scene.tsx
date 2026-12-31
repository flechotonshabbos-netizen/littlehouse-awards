'use client';

import { useMemo } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutCubic, easeOutExpo, pt } from '@/lib/cinema-math';
import { actionColors, actionsBoardTimeline } from '@/lib/cinema-social';
import { guestActions } from '@/lib/guest-slaps';

// Foto mais curtida e o ranking de quem mais recebeu ações (soma de todas).
export function ActionsBoardScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = useMemo(() => actionsBoardTimeline(data.social), [data]);
  const { liked, targeted } = line.stats;
  const inLiked = liked.length > 0 && t < line.likedEnd;
  const max = Math.max(1, ...targeted.map((row) => row.value));
  const leaderAt = targeted.length ? line.rowAt(0) : Infinity;
  const flashAt = line.likedAt + 1;

  useCues([
    ...(liked.length ? [
      { at: line.likedAt, run: () => audio.whoosh(0.5, false, 0.3) },
      { at: flashAt - 0.4, run: () => audio.duck(3.2) },
      { at: flashAt, run: () => { audio.shutter(); fx.flash(1); } },
      { at: flashAt + 0.35, run: () => { audio.shutter(); fx.flash(0.6); } },
      { at: flashAt + 0.9, run: () => { audio.impact(1); audio.sparkle(12); fx.emojiBurst(0.5, 0.45, ['❤️', '📸', '✨'], 20); fx.shockwave(0.5, 0.45); } },
    ] : []),
    ...(targeted.length ? [
      { at: line.titleAt + 0.1, run: () => { audio.impact(0.9); audio.whoosh(0.6, false, 0.35); fx.shake(0.6); } },
      ...targeted.map((_, index) => ({ at: line.rowAt(index), run: () => { if (index) audio.tick(0, 0.14); } })),
      { at: leaderAt + 0.1, run: () => {
        audio.impact(1.5); audio.fanfare(); audio.applause(3.5);
        fx.flash(0.8); fx.confetti(150, true); fx.emojiRain(guestActions.map((action) => action.emoji), 40); fx.shake(1.3);
      } },
    ] : []),
  ]);

  if (inLiked) {
    const top = liked[0];
    const enter = p(line.likedAt, 0.9, easeOutBack);
    const roll = p(flashAt + 0.9, 1.3, easeOutExpo);
    return (
      <div className="cin-scene cin-ab">
        <p className="cin-kicker" style={{ opacity: enter }}>Convidados · curtidas</p>
        <h2 style={{ opacity: enter }}>A foto mais curtida</h2>
        <div className="cin-ab-polaroid" style={{ opacity: enter, transform: `rotate(${(1 - enter) * -25 - 3}deg) scale(${0.5 + enter * 0.5})` }}>
          <GuestAvatar name={top.name} photoId={top.photoId} />
          <strong>{top.name}</strong>
        </div>
        <p className="cin-ab-likes" style={{ opacity: p(flashAt + 0.9, 0.5) }}>❤️ {pt(Math.round(top.value * roll))} {top.value === 1 ? 'curtida' : 'curtidas'}</p>
        {liked.length > 1 && (
          <p className="cin-small" style={{ opacity: p(flashAt + 1.8, 0.6) }}>
            {liked.slice(1).map((row, index) => `${index + 2}º ${row.name} (${pt(row.value)})`).join('  ·  ')}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="cin-scene cin-ab">
      <SceneTitle kicker="Convidados" title="Os mais visados" start={line.titleAt} settleAt={line.titleEnd - 0.2} />
      <ol className="cin-ab-list">
        {targeted.map((row, index) => {
          const at = line.rowAt(index);
          const enter = p(at, 0.5, easeOutBack);
          const grow = p(at + 0.1, 1.1, easeOutCubic);
          const leader = index === 0;
          const glow = leader ? p(leaderAt, 0.6) : 0;
          return (
            <li key={row.id} className={leader ? 'cin-leader' : undefined} style={{
              opacity: enter, transform: `translateX(${u((1 - enter) * -8)}) scale(${1 + glow * 0.04})`,
            }}>
              <span className="cin-pos">{index + 1}º</span>
              <GuestAvatar name={row.name} photoId={row.photoId} compact />
              <strong>{row.name}</strong>
              <span className="cin-ab-stack">
                <span style={{ width: (row.value / max) * grow * 100 + '%' }}>
                  {guestActions.map(({ id }) => row.counts[id] ? <i key={id} style={{ flexGrow: row.counts[id], background: actionColors[id] }} /> : null)}
                </span>
              </span>
              <span className="cin-ab-emojis">{guestActions.filter(({ id }) => row.counts[id]).map(({ id, emoji }) => `${emoji}${pt(row.counts[id] ?? 0)}`).join(' ')}</span>
              <span className="cin-count">{pt(Math.round(row.value * grow))}</span>
            </li>
          );
        })}
      </ol>
      {t > leaderAt + 0.4 && targeted[0] && (
        <p className="cin-hint cin-hint-low" style={{ opacity: p(leaderAt + 0.4, 0.8) }}>
          {targeted[0].name} foi o alvo preferido da casa
        </p>
      )}
    </div>
  );
}
