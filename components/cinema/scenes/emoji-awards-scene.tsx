'use client';

import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import type { SceneApi } from '@/components/cinema/scene-context';
import { clamp01, easeInOutCubic, easeOutBack, easeOutElastic, easeOutExpo, pt } from '@/lib/cinema-math';
import { emojiAwardCopy, emojiAwardsTimeline, emojiColors } from '@/lib/cinema-social';
import { queridometroOptions } from '@/lib/types';
import type { QueridometroEmoji } from '@/lib/types';

type AwardEmoji = Exclude<QueridometroEmoji, 'heart'>;
const emojiOf = (id: QueridometroEmoji) => queridometroOptions.find((option) => option.id === id)!.emoji;
const hitAt = 1.2;

// Efeito sonoro e visual de cada emoji, disparado no instante do "golpe".
function hit(id: AwardEmoji, { audio, fx }: Pick<SceneApi, 'audio' | 'fx'>) {
  const emoji = emojiOf(id);
  if (id === 'bomb') { audio.explosion(); fx.flash(1); fx.shake(1.8); fx.burst(0.5, 0.36, 220, 1.6, ['#ff8c2b', '#ffd166', '#ff4d4d', '#ffffff']); fx.emojiBurst(0.5, 0.36, ['💥', '🔥'], 16, 1.4); return; }
  if (id === 'snake') { audio.snakeHiss(); fx.emojiBurst(0.5, 0.36, [emoji], 10, 0.8); return; }
  if (id === 'bag') { audio.whoosh(0.5, false, 0.4); audio.impact(0.7); fx.emojiBurst(0.5, 0.36, ['🧳', '✈️', '🚪'], 12); return; }
  if (id === 'vomit') { audio.gross(); fx.shake(0.9); fx.burst(0.5, 0.4, 120, 1, ['#9acd32', '#6b8e23', '#c5e17a']); return; }
  if (id === 'cookie') { audio.crunch(); fx.burst(0.5, 0.36, 110, 0.9, ['#d9a066', '#8b5a2b', '#f3d2a2']); fx.emojiBurst(0.5, 0.36, ['🍪'], 8); return; }
  if (id === 'broken') { audio.shatter(); audio.impact(0.6); fx.shake(0.7); fx.emojiBurst(0.5, 0.36, ['💔'], 14); return; }
  audio.chime([0, 7], 0, 0.16); audio.sparkle(8); fx.emojiBurst(0.5, 0.4, ['🌱', '🍃', '🌿'], 16, 0.8);
}

// Animação do emoji gigante antes de revelar quem ganhou (tempo local `l` desde o início do prêmio).
function BigEmoji({ id, l }: { id: AwardEmoji; l: number }) {
  const emoji = emojiOf(id);
  const k = clamp01(l / hitAt);
  let style: CSSProperties = {};
  let extra: ReactNode = null;
  if (id === 'bomb') {
    const fuse = Math.max(0, Math.ceil((hitAt - l) / 0.4));
    style = { transform: `scale(${l < hitAt ? 1 + Math.sin(l * 30) * 0.06 : 1.4})`, opacity: l < hitAt + 0.2 ? 1 : 0 };
    extra = l < hitAt ? <span className="cin-ea-fuse">{fuse}</span> : null;
  } else if (id === 'snake') {
    const x = (1 - easeInOutCubic(k)) * -50;
    style = { transform: `translate(${u(x)}, ${u(Math.sin(l * 9) * 2 * (1 - k))}) rotate(${Math.sin(l * 9) * 14 * (1 - k)}deg)` };
  } else if (id === 'bag') {
    const leave = l > hitAt ? easeInOutCubic(clamp01((l - hitAt) / 0.7)) : 0;
    style = { transform: `translate(${u((1 - easeOutBack(k)) * -45 + leave * 60)}, 0) rotate(${Math.sin(l * 14) * 4}deg)`, opacity: 1 - leave };
    extra = <span className="cin-ea-door" style={{ opacity: l > 0.3 && l < hitAt + 0.9 ? 1 : 0 }}>🚪</span>;
  } else if (id === 'vomit') {
    style = { transform: `rotate(${Math.sin(l * 12) * 12 * k}deg) scale(${0.4 + easeOutBack(k) * 0.6})` };
  } else if (id === 'cookie') {
    // Cada mordida é um círculo transparente na máscara; o brilho fica no elemento de fora.
    const bites = Math.min(3, Math.floor(l / 0.4));
    const spots = ['88% 12%', '62% 4%', '98% 40%'].slice(0, bites);
    const mask = spots.length ? spots.map((at) => `radial-gradient(circle at ${at}, transparent 0 17%, #000 17.5%)`).join(', ') : undefined;
    return (
      <span className="cin-ea-big" style={{ transform: `scale(${0.5 + easeOutBack(k) * 0.5})` }}>
        <span style={{ display: 'inline-block', maskImage: mask, WebkitMaskImage: mask, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }}>{emoji}</span>
      </span>
    );
  } else if (id === 'broken') {
    const split = l > hitAt ? easeOutExpo(clamp01((l - hitAt) / 0.6)) : 0;
    if (l < hitAt) {
      style = { transform: `scale(${0.5 + easeOutElastic(k) * 0.5})` };
      return <span className="cin-ea-big" style={style}>❤️</span>;
    }
    return (
      <span className="cin-ea-big cin-ea-split">
        <span style={{ clipPath: 'inset(0 50% 0 0)', transform: `translateX(${u(-split * 6)}) rotate(${-split * 18}deg)` }}>❤️</span>
        <span style={{ clipPath: 'inset(0 0 0 50%)', transform: `translateX(${u(split * 6)}) rotate(${split * 18}deg)` }}>❤️</span>
      </span>
    );
  } else {
    style = { transform: `scaleY(${easeOutElastic(k)}) scaleX(${0.6 + easeOutBack(k) * 0.4})`, transformOrigin: '50% 100%' };
  }
  return <span className="cin-ea-big" style={style}>{emoji}{extra}</span>;
}

export function EmojiAwardsScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = useMemo(() => emojiAwardsTimeline(data), [data]);
  const index = Math.min(line.awards.length - 1, Math.max(0, Math.floor((t - line.awardAt(0)) / line.per)));
  const award = line.awards[index];
  const at = line.awardAt(index);
  const l = t - at;
  const started = t >= line.awardAt(0);

  useCues([
    { at: 0.1, run: () => { audio.impact(1); audio.whoosh(0.6, false, 0.35); fx.emojiRain(line.awards.map((item) => emojiOf(item.id)), 30); } },
    ...line.awards.flatMap((item, order) => [
      { at: line.awardAt(order), run: () => { audio.whoosh(0.4, false, 0.25); if (item.id === 'bomb') audio.tick(0, 0.2); } },
      ...(item.id === 'bomb' ? [0.4, 0.8].map((offset) => ({ at: line.awardAt(order) + offset, run: () => audio.tick(0, 0.2) })) : []),
      ...(item.id === 'cookie' ? [0.4, 0.8].map((offset) => ({ at: line.awardAt(order) + offset, run: () => audio.crunch() })) : []),
      { at: line.awardAt(order) + hitAt - 0.4, run: () => audio.duck(2.8) },
      { at: line.awardAt(order) + hitAt, run: () => hit(item.id, { audio, fx }) },
      { at: line.awardAt(order) + hitAt + 0.9, run: () => { audio.impact(0.7); audio.pop(0); } },
    ]),
  ]);

  const copy = award ? emojiAwardCopy[award.id] : null;
  const reveal = p(at + hitAt + 0.7, 0.7, easeOutBack);
  const roll = p(at + hitAt + 0.8, 1.2, easeOutExpo);
  const exit = l > line.per - 0.45 ? clamp01((line.per - l) / 0.45) : 1;
  const winner = award?.top[0];

  return (
    <div className="cin-scene cin-ea">
      <SceneTitle kicker="Queridômetro" title="Os prêmios da casa" settleAt={line.titleEnd - 0.2} />
      {started && award && copy && winner && (
        <div key={award.id} className={'cin-ea-stage cin-ea-' + award.id} style={{ '--qc': emojiColors[award.id], opacity: exit } as CSSProperties}>
          {award.id === 'vomit' && l > hitAt && <div className="cin-ea-tint" style={{ opacity: Math.max(0, 0.55 - (l - hitAt) * 0.4) }} />}
          <div className="cin-ea-emoji"><BigEmoji id={award.id} l={l} /></div>
          <div className="cin-ea-card" style={{ opacity: reveal, transform: `scale(${0.6 + reveal * 0.4}) translateY(${u((1 - reveal) * 5)})` }}>
            <span className="cin-querido-rank">{copy.title}</span>
            <div className="cin-ea-winner">
              <GuestAvatar name={winner.name} photoId={winner.photoId} />
              <div>
                <strong>{winner.name}</strong>
                <span className="cin-ea-count">{emojiOf(award.id)} {pt(Math.round(winner.value * roll))}</span>
                <em>{copy.line}</em>
              </div>
            </div>
            {award.top.length > 1 && (
              <ol className="cin-ea-runners" start={2}>
                {award.top.slice(1).map((runner, order) => {
                  const enter = p(at + hitAt + 1.4 + order * 0.25, 0.5, easeOutBack);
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
