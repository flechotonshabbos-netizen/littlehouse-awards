'use client';

import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import type { SceneApi } from '@/components/cinema/scene-context';
import { clamp01, easeInOutCubic, easeOutBack, easeOutElastic, easeOutExpo, pt } from '@/lib/cinema-math';
import { actionAwardCopy, actionColors, actionsTimeline } from '@/lib/cinema-social';
import { formatActionCount, guestActions } from '@/lib/guest-slaps';
import type { GuestAction } from '@/lib/guest-slaps';

const emojiOf = (id: GuestAction) => guestActions.find((action) => action.id === id)!.emoji;
// Instantes dos golpes de cada ação, relativos ao início do prêmio.
const hits: Record<GuestAction, number[]> = {
  slap: [0.7, 1.05, 1.4], kiss: [0.8, 1.3], kick: [0.9], finger: [0.8], hug: [0.9],
};

function hitFx(id: GuestAction, order: number, { audio, fx }: Pick<SceneApi, 'audio' | 'fx'>) {
  if (id === 'slap') { audio.slap(1 + order * 0.15); fx.shake(0.6 + order * 0.3); fx.burst(order % 2 ? 0.56 : 0.44, 0.4, 40, 0.8, ['#ffcf4d', '#ffffff']); if (order === 2) fx.flash(0.5); return; }
  if (id === 'kiss') { audio.kiss(); fx.emojiBurst(0.5, 0.4, ['💋', '❤️', '😘'], 12, 0.8); return; }
  if (id === 'kick') { audio.boing(); audio.impact(1); fx.shake(1.3); fx.burst(0.5, 0.42, 90, 1.2, ['#5ab0ff', '#ffffff', '#f4ce85']); return; }
  if (id === 'finger') { audio.beep(0.75); fx.shake(0.4); return; }
  audio.chime([0, 4, 7], 0, 0.18); audio.sparkle(10); fx.emojiBurst(0.5, 0.42, ['🫂', '💛', '🤗'], 14, 0.7); fx.shockwave(0.5, 0.42, '#ffb37a');
}

// Avatar do vencedor com a animação da ação (tempo local `l`).
function Target({ id, l, name, photoId }: { id: GuestAction; l: number; name: string; photoId: string | null }) {
  const first = hits[id][0];
  const after = l - first;
  let avatar: CSSProperties = {};
  let overlay: ReactNode = null;

  if (id === 'slap') {
    const index = hits.slap.filter((at) => l >= at).length - 1;
    const since = index >= 0 ? l - hits.slap[index] : 0;
    const side = index % 2 === 0 ? 1 : -1;
    const knock = index >= 0 ? Math.exp(-since * 6) * Math.cos(since * 20) : 0;
    avatar = { transform: `rotate(${side * knock * 16}deg) translateX(${u(side * knock * 2)})` };
    const nextAt = hits.slap.find((at) => at > l);
    const handIn = nextAt === undefined ? 1 : clamp01(1 - (nextAt - l) / 0.3);
    const handSide = nextAt === undefined ? side : (hits.slap.indexOf(nextAt) % 2 === 0 ? 1 : -1);
    overlay = (
      <>
        {nextAt !== undefined && (
          <span className="cin-act-prop" style={{ transform: `translateX(${u(-handSide * (1 - handIn) * 30 - handSide * 6)}) rotate(${-handSide * (1 - handIn) * 50}deg) scaleX(${handSide})` }}>🖐️</span>
        )}
        {index >= 0 && since < 0.5 && (
          <span className="cin-act-pow" style={{ transform: `scale(${easeOutBack(clamp01(since / 0.15)) * (1 + index * 0.15)}) rotate(${side * 8}deg)`, opacity: 1 - clamp01((since - 0.3) / 0.2) }}>PÁ!</span>
        )}
      </>
    );
  } else if (id === 'kiss') {
    const stamps = hits.kiss.filter((at) => l >= at);
    avatar = { boxShadow: `0 0 ${u(clamp01(after) * 5)} #ff6fae`, borderRadius: '50%' };
    const nextAt = hits.kiss.find((at) => at > l);
    overlay = (
      <>
        {nextAt !== undefined && <span className="cin-act-prop" style={{ transform: `scale(${1 + clamp01((nextAt - l) / 0.4) * 2.5})`, opacity: clamp01(1 - (nextAt - l) / 0.4) }}>💋</span>}
        {stamps.map((at, index) => (
          <span key={at} className="cin-act-stamp" style={{
            left: index ? '58%' : '22%', top: index ? '50%' : '18%',
            transform: `rotate(${index ? 18 : -14}deg) scale(${easeOutBack(clamp01((l - at) / 0.2))})`,
          }}>💋</span>
        ))}
      </>
    );
  } else if (id === 'kick') {
    const foot = clamp01(1 - (first - l) / 0.5);
    const fly = after > 0 ? Math.sin(clamp01(after / 0.9) * Math.PI) : 0;
    const settle = after > 0.9 ? easeOutElastic(clamp01((after - 0.9) / 0.8)) : 0;
    avatar = { transform: `translate(${u(fly * 14 * (1 - settle))}, ${u(-fly * 5 * (1 - settle))}) rotate(${fly * 220 * (1 - settle)}deg)` };
    overlay = after < 0.4 ? (
      <span className="cin-act-prop" style={{ transform: `translate(${u((1 - foot) * -35)}, ${u((1 - foot) * 18)}) rotate(${(1 - foot) * -60 + 20}deg)` }}>🦶</span>
    ) : null;
  } else if (id === 'finger') {
    const show = clamp01(l / 0.4);
    overlay = (
      <>
        <span className="cin-act-prop" style={{ transform: `scale(${easeOutBack(show)})`, filter: after > 0 ? `blur(${u(1.2)})` : undefined }}>🖕</span>
        {after > 0 && (
          <span className="cin-act-censor" style={{ transform: `scaleX(${easeOutExpo(clamp01(after / 0.2))}) rotate(-6deg)` }}>CENSURADO</span>
        )}
      </>
    );
  } else {
    const wrap = easeInOutCubic(clamp01((l - first + 0.5) / 0.6));
    const glow = after > 0 ? 0.6 + Math.sin(after * 6) * 0.4 : 0;
    avatar = { boxShadow: `0 0 ${u(glow * 6)} #ffb37a`, borderRadius: '50%', transform: `scale(${1 + glow * 0.05})` };
    overlay = (
      <>
        <span className="cin-act-arm" style={{ transform: `translateX(${u(-(1 - wrap) * 25 - 10)}) scaleX(-1)` }}>🤗</span>
        <span className="cin-act-arm" style={{ transform: `translateX(${u((1 - wrap) * 25 + 10)})` }}>🤗</span>
      </>
    );
  }

  return (
    <div className="cin-act-target">
      <span style={avatar} className="cin-act-avatar"><GuestAvatar name={name} photoId={photoId} /></span>
      {overlay}
    </div>
  );
}

export function ActionsScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = useMemo(() => actionsTimeline(data.social), [data]);
  const { stats } = line;
  const firstAward = line.awardAt(0);
  const inAwards = t >= firstAward - 0.3 && stats.awards.length > 0;
  const index = Math.min(stats.awards.length - 1, Math.max(0, Math.floor((t - firstAward) / line.per)));
  const award = stats.awards[index];
  const at = line.awardAt(index);
  const l = t - at;

  useCues([
    { at: 0.1, run: () => { audio.slap(0.8); fx.shake(0.6); fx.emojiRain(guestActions.map((action) => action.emoji), 34); } },
    ...guestActions.map((action, order) => ({
      at: line.chipAt(order) + 0.2,
      run: () => {
        if (action.id === 'slap') audio.slap(0.6);
        else if (action.id === 'kiss') audio.kiss();
        else if (action.id === 'kick') audio.boing();
        else if (action.id === 'finger') audio.beep(0.18);
        else audio.pop(2);
      },
    })),
    { at: line.totalAt, run: () => { audio.impact(1.2); fx.shockwave(0.5, 0.75, '#f4ce85', true); fx.shake(0.8); } },
    ...stats.awards.flatMap((item, order) => [
      { at: line.awardAt(order), run: () => audio.whoosh(0.4, false, 0.3) },
      { at: line.awardAt(order) + 0.4, run: () => audio.duck(3.4) },
      ...hits[item.id].map((offset, hitIndex) => ({ at: line.awardAt(order) + offset, run: () => hitFx(item.id, hitIndex, { audio, fx }) })),
      { at: line.awardAt(order) + 2.2, run: () => { audio.impact(0.7); audio.pop(0); } },
    ]),
  ]);

  const reveal = p(at + 2.1, 0.6, easeOutBack);
  const roll = p(at + 2.2, 1.2, easeOutExpo);
  const exit = l > line.per - 0.45 ? clamp01((line.per - l) / 0.45) : 1;
  const winner = award?.top[0];
  const copy = award ? actionAwardCopy[award.id] : null;

  return (
    <div className="cin-scene cin-act">
      <SceneTitle kicker="Convidados" title="Tapas, beijos e chutes" settleAt={line.titleEnd - 0.2} />
      {!inAwards && (
        <div className="cin-act-intro">
          <div className="cin-act-chips">
            {guestActions.map((action, order) => {
              const chipAt = line.chipAt(order);
              const enter = p(chipAt, 0.6, easeOutElastic);
              const chipRoll = p(chipAt + 0.15, 1.3, easeOutExpo);
              return (
                <div key={action.id} className="cin-act-chip" style={{
                  '--ac': actionColors[action.id], opacity: t >= chipAt ? 1 : 0,
                  transform: `translateY(${u((1 - enter) * 12)}) rotate(${(1 - enter) * (order % 2 ? 12 : -12)}deg)`,
                } as CSSProperties}>
                  <span>{action.emoji}</span>
                  <strong>{pt(Math.round(stats.totals[action.id] * chipRoll))}</strong>
                  <em>{action.many}</em>
                </div>
              );
            })}
          </div>
          <p className="cin-act-total" style={{ opacity: p(line.totalAt, 0.5), transform: `scale(${0.6 + p(line.totalAt, 0.7, easeOutBack) * 0.4})` }}>
            <b>{pt(Math.round(stats.total * p(line.totalAt, 1.4, easeOutExpo)))}</b> interações anônimas entre os convidados
          </p>
        </div>
      )}
      {inAwards && award && winner && copy && (
        <div key={award.id} className="cin-act-stage" style={{ '--ac': actionColors[award.id], opacity: Math.min(exit, p(at - 0.3, 0.3)) } as CSSProperties}>
          <span className="cin-querido-rank cin-act-title">{emojiOf(award.id)} {copy.title}</span>
          <Target id={award.id} l={l} name={winner.name} photoId={winner.photoId} />
          <div className="cin-act-card" style={{ opacity: reveal, transform: `scale(${0.7 + reveal * 0.3})` }}>
            <strong>{winner.name}</strong>
            <span className="cin-act-count">{copy.verb} {formatActionCount(award.id, Math.round(winner.value * roll))}</span>
            {award.top.length > 1 && (
              <ol className="cin-ea-runners" start={2}>
                {award.top.slice(1).map((runner, order) => {
                  const enter = p(at + 2.7 + order * 0.25, 0.5, easeOutBack);
                  return (
                    <li key={runner.id} style={{ opacity: enter, transform: `translateY(${u((1 - enter) * 2)})` }}>
                      <span className="cin-pos">{order + 2}º</span>
                      <GuestAvatar name={runner.name} photoId={runner.photoId} compact />
                      <span>{runner.name}</span>
                      <b>{pt(runner.value)}</b>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
