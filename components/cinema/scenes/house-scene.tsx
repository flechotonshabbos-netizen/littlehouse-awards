'use client';

import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack, easeOutExpo } from '@/lib/cinema-math';
import { houseTimeline } from '@/lib/cinema-timeline';

const visualOrder = [2, 1, 3] as const;

export function HouseScene() {
  const { p, data, audio, fx, reduced, t } = useScene();
  const line = houseTimeline(data);
  const { podium, others } = line;
  const reversed = [...others].reverse();

  const cues = [
    { at: 0.1, run: () => { audio.impact(1.1); audio.whoosh(0.6, false, 0.4); fx.shockwave(0.5, 0.35, '#f4ce85'); fx.shake(0.8); } },
    ...reversed.map((_, index) => ({
      at: line.titleEnd + index * line.perOther,
      run: () => { audio.tick(index * 0.5, 0.14); if (index % 3 === 0) audio.whoosh(0.3, true, 0.12); },
    })),
    ...podium.flatMap((_, index) => {
      const place = podium.length - index;
      const at = line.revealAt(place);
      const first = place === 1;
      return [
        { at: at - (first ? 3.4 : 2.5), run: () => (first ? audio.riser(3.3) : audio.drumroll(2.4)) },
        { at: at - (first ? 1.1 : 0), run: () => { if (first) fx.flash(0.2); } },
        { at, run: () => {
          audio.impact(first ? 1.8 : 1.1);
          fx.shockwave(place === 2 ? 0.27 : place === 1 ? 0.5 : 0.73, 0.55, first ? '#ffe8a8' : '#c5ccd7', first);
          fx.burst(place === 2 ? 0.27 : place === 1 ? 0.5 : 0.73, 0.5, first ? 220 : 120, first ? 1.5 : 1);
          fx.shake(first ? 2 : 1.1);
          fx.flash(first ? 1 : 0.5);
          if (first) {
            audio.fanfare();
            audio.applause(5.5);
            fx.confetti(240, true);
            fx.fireworksShow(10, 260, true);
          } else {
            audio.chime([0, 4, 7], 0.08);
            fx.sparks(place === 2 ? 0.27 : 0.73, 0.6, 50);
          }
        } },
      ];
    }),
  ];
  useCues(cues);

  if (!podium.length) {
    return (
      <div className="cin-scene">
        <SceneTitle kicker="Ranking da casa" title="Ninguém venceu um tema" />
        <p className="cin-hint">Os votos ficaram divididos esta noite.</p>
      </div>
    );
  }

  const othersOut = p(line.othersEnd, 0.6);

  return (
    <div className="cin-scene cin-house">
      <SceneTitle kicker="Ranking da casa" title="Quem mais venceu" settleAt={line.titleEnd} />

      {others.length > 0 && othersOut < 1 && (
        <ul className="cin-others" style={{ opacity: 1 - othersOut, transform: `scale(${1 - othersOut * 0.15})` }}>
          {reversed.map((person, index) => {
            const enter = p(line.titleEnd + index * line.perOther, 0.45, easeOutBack);
            return (
              <li key={person.id} style={{ opacity: enter, transform: `translateY(${u((1 - enter) * 3)}) scale(${0.7 + enter * 0.3})` }}>
                <span className="cin-pos">{person.wins ? person.position + 'º' : '—'}</span>
                <GuestAvatar name={person.name} photoId={person.photoId} compact />
                <div>
                  <strong>{person.name}</strong>
                  <span className="cin-small">{person.wins} {person.wins === 1 ? 'tema' : 'temas'}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="cin-podium" style={{ opacity: p(line.podiumStart, 0.8) }}>
        <div className="cin-spotlight" style={{ opacity: p(line.revealAt(1) - 0.2, 0.9) }} aria-hidden="true" />
        {visualOrder.map((place) => {
          const person = podium[place - 1];
          const at = line.revealAt(place);
          const rise = p(at - 0.15, 0.9, easeOutBack);
          const info = p(at + 0.2, 0.7, easeOutBack);
          const count = p(at + 0.3, 1.2, easeOutExpo);
          const height = place === 1 ? 23 : place === 2 ? 16 : 11;
          const waiting = t < at - 0.15;
          return (
            <div key={place} className={'cin-step cin-step-' + place}>
              {person && (
                <div className="cin-step-person" style={{
                  opacity: info, transform: `translateY(${u((1 - info) * -14)}) scale(${0.5 + info * 0.5})`,
                }}>
                  <GuestAvatar name={person.name} photoId={person.photoId} />
                  <strong>{person.name}</strong>
                  <span>{Math.round(person.wins * count)} {person.wins === 1 ? 'tema vencido' : 'temas vencidos'}</span>
                </div>
              )}
              <div className="cin-step-block" style={{ height: u(waiting ? 5 : 5 + (height - 5) * rise) }}>
                <b>{place}º</b>
                {waiting && <i aria-hidden="true">?</i>}
                {place === 1 && !waiting && !reduced && <em aria-hidden="true" style={{ opacity: 0.5 + Math.sin(t * 6) * 0.3 }} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
