'use client';

import { useMemo } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { clamp01, easeOutBack, lerp, pt } from '@/lib/cinema-math';
import { heartRaceTimeline } from '@/lib/cinema-social';

const visibleRows = 8;
const dayFormatter = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayLabel = (day: string) => dayFormatter.format(new Date(day + 'T12:00:00Z')).replace('.', '');

// Corrida dos corações: acumulado de ❤️ dia após dia, com as barras trocando de posição.
export function HeartRaceScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = useMemo(() => heartRaceTimeline(data), [data]);
  const { race } = line;
  const last = race.frames.length - 1;

  // Posição contínua na linha do tempo: dia atual + fração até o próximo.
  const cursor = clamp01((t - line.raceStart) / Math.max(0.001, line.raceEnd - line.raceStart)) * last;
  const dayIndex = Math.min(last, Math.floor(cursor));
  const fraction = cursor - dayIndex;
  const current = race.frames[dayIndex];
  const nextFrame = race.frames[Math.min(last, dayIndex + 1)];
  const values = race.people.map((guest) => ({
    ...guest,
    value: lerp(current.values.get(guest.id) ?? 0, nextFrame.values.get(guest.id) ?? 0, fraction),
  })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'pt-BR'));
  const rankOf = new Map(values.map((guest, rank) => [guest.id, rank]));
  const max = Math.max(1, values[0]?.value ?? 1);
  const finalLeader = race.leaders[last];
  const winner = race.people.find((guest) => guest.id === finalLeader);
  const ended = t >= line.raceEnd;

  useCues([
    { at: 0.1, run: () => { audio.heartbeat(); audio.whoosh(0.6, false, 0.35); fx.emojiRain(['❤️'], 18); } },
    ...race.frames.map((_, index) => ({
      at: line.raceStart + index * line.step,
      run: () => audio.tick(0, 0.12),
    })),
    ...race.leaders.flatMap((leader, index) => index > 0 && leader && leader !== race.leaders[index - 1] ? [{
      at: line.raceStart + index * line.step,
      run: () => { audio.swish(); audio.pop(4); fx.sparks(0.2, 0.32, 30); },
    }] : []),
    { at: line.raceEnd + 0.1, run: () => {
      audio.impact(1.3); audio.fanfare();
      fx.confetti(140, true); fx.emojiRain(['❤️', '💖', '💘'], 50); fx.shockwave(0.3, 0.3, '#ff4d6d', true); fx.shake(1.1);
    } },
  ]);

  return (
    <div className="cin-scene cin-race">
      <SceneTitle kicker="Queridômetro · dia a dia" title="Corrida dos corações" settleAt={line.titleEnd - 0.2} />
      <div className="cin-race-board" style={{ opacity: p(line.titleEnd, 0.6), height: u(visibleRows * 4.7) }}>
        {race.people.map((guest) => {
          const rank = rankOf.get(guest.id) ?? 0;
          const value = values[rank].value;
          const leader = rank === 0 && value > 0;
          return (
            <div key={guest.id} className={'cin-race-row' + (leader ? ' cin-race-leader' : '')} style={{
              transform: `translateY(${u(rank * 4.7)})`, opacity: rank < visibleRows ? 1 : 0,
            }}>
              <span className="cin-pos">{rank + 1}º</span>
              <GuestAvatar name={guest.name} photoId={guest.photoId} compact />
              <strong>{guest.name}</strong>
              <span className="cin-race-track">
                <i style={{ width: (value / max) * 100 + '%' }} />
              </span>
              <span className="cin-count">❤️ {pt(Math.round(value))}</span>
            </div>
          );
        })}
      </div>
      <div className="cin-race-day" style={{ opacity: p(line.raceStart - 0.3, 0.5) * (1 - p(line.raceEnd + 0.2, 0.4)) }}>
        <span>Dia {dayIndex + 1} de {race.frames.length}</span>
        <b>{dayLabel(current.day)}</b>
      </div>
      {ended && winner && (
        <p className="cin-hint cin-hint-low" style={{ opacity: p(line.raceEnd + 0.3, 0.6), transform: `scale(${0.9 + p(line.raceEnd + 0.3, 0.6, easeOutBack) * 0.1})` }}>
          {winner.name} terminou na frente e liderou {race.leadDays.get(winner.id) ?? 0} de {race.frames.length} dias
        </p>
      )}
    </div>
  );
}
