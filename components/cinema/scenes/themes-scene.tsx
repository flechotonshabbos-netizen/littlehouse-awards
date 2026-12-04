'use client';

import { Trophy } from 'lucide-react';
import { GuestAvatar } from '@/components/guest-avatar';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { clamp01, easeOutBack, easeOutCubic, easeOutExpo } from '@/lib/cinema-math';
import { themesTimeline } from '@/lib/cinema-timeline';

const places = [3, 2, 1] as const;

function RelevancePodium({ local }: { local: number }) {
  const { p, data } = useScene();
  const revealAt = (place: number) => (place === 3 ? 3.2 : place === 2 ? 6.6 : 10.4);

  return (
    <div className="cin-relevance">
      {[1, 2, 3].map((place) => {
        const themes = data.results.filter((theme) => theme.relevancePosition === place);
        const at = revealAt(place);
        const enter = p(at, 0.7, easeOutBack);
        const shown = local >= at;
        return (
          <div key={place} className={'cin-relevance-row cin-relevance-' + place}
            style={{ transform: `scale(${shown ? 0.8 + enter * 0.2 : 1})` }}>
            <b>{place}º</b>
            <div>
              {shown && themes.length ? themes.map((theme) => (
                <p key={theme.id} style={{ opacity: enter, transform: `translateX(${u((1 - enter) * 10)})` }}>
                  <strong>{theme.title}</strong>
                  <span>saldo {theme.relevanceScore > 0 ? '+' : ''}{Math.round(theme.relevanceScore * p(at + 0.2, 1, easeOutExpo))}</span>
                </p>
              )) : <p className="cin-unknown">{shown ? 'Sem colocado' : '???'}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ThemesScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = themesTimeline(data);
  const start = line.intro + line.podiumDuration;
  const index = Math.min(data.results.length - 1, Math.max(0, Math.floor((t - start) / line.perTheme)));
  const local = t - start - index * line.perTheme;
  const theme = data.results[index];

  useCues([
    { at: 0.1, run: () => { audio.impact(1); audio.whoosh(0.6, true, 0.4); fx.shockwave(0.5, 0.3); fx.shake(0.6); } },
    ...(line.podium ? [
      { at: line.intro + 0.7, run: () => audio.whoosh(0.7, true, 0.3) },
      { at: line.intro + 3.2 - 2.2, run: () => audio.drumroll(2.2) },
      { at: line.intro + 3.2, run: () => { audio.impact(1); audio.chime([0, 4, 7]); fx.burst(0.5, 0.65, 80); fx.shake(0.8); } },
      { at: line.intro + 6.6 - 2.2, run: () => audio.drumroll(2.2) },
      { at: line.intro + 6.6, run: () => { audio.impact(1.2); audio.chime([0, 4, 7, 12]); fx.burst(0.5, 0.5, 110); fx.shake(1.1); } },
      { at: line.intro + 10.4 - 3, run: () => audio.riser(3) },
      { at: line.intro + 10.4, run: () => {
        audio.impact(1.7); audio.fanfare(); audio.applause(4);
        fx.shockwave(0.5, 0.35, '#ffe8a8', true); fx.burst(0.5, 0.35, 200, 1.4); fx.confetti(140, true); fx.flash(0.9); fx.shake(1.6);
        fx.fireworksShow(5, 300);
      } },
    ] : []),
    ...data.results.flatMap((entry, order) => {
      const at = start + order * line.perTheme;
      const options = entry.optionResults ?? entry.winners;
      return [
        { at: at + 0.1, run: () => audio.whoosh(0.55, true, 0.3) },
        ...(options.some((option) => option.votes > 0) ? [
          { at: at + 1.2, run: () => { for (let step = 0; step < 6; step += 1) window.setTimeout(() => audio.tick(step, 0.1), step * 90); } },
          { at: at + 3.1, run: () => { audio.pop(7); audio.sparkle(8); fx.burst(0.5, 0.52, 70, 1); fx.sparks(0.5, 0.6, 24); } },
        ] : []),
      ];
    }),
  ]);

  if (t < start) {
    return (
      <div className="cin-scene cin-themes">
        <SceneTitle kicker="Temas" title="Os temas mais relevantes" settleAt={line.intro - 0.2} />
        {line.podium && <RelevancePodium local={t - line.intro} />}
      </div>
    );
  }

  const options = (theme.optionResults ?? theme.winners).slice(0, 5);
  const max = Math.max(0, ...options.map((option) => option.votes));
  const enter = p(start + index * line.perTheme, 0.6, easeOutBack);
  const leave = clamp01((local - (line.perTheme - 0.55)) / 0.5);
  const titleChars = Math.floor([...theme.title].length * p(start + index * line.perTheme + 0.25, 0.9, (x) => x));
  const small = [...theme.title].length > 38;

  return (
    <div className="cin-scene cin-themes">
      <div className="cin-theme-card" style={{
        opacity: Math.min(enter, 1 - leave),
        transform: `translateX(${u((1 - enter) * 12 - leave * 12)}) scale(${0.92 + Math.min(enter, 1 - leave) * 0.08})`,
      }}>
        <p className="cin-kicker">Tema {index + 1} de {data.results.length}</p>
        <h2 className={small ? 'cin-theme-title cin-theme-title-small' : 'cin-theme-title'}>
          {[...theme.title].map((char, position) => (
            <span key={position} style={{ opacity: position < titleChars ? 1 : 0 }}>{char}</span>
          ))}
        </h2>
        {options.length && max > 0 ? (
          <ol className="cin-options">
            {options.map((option, order) => {
              const optionStart = 1 + order * 0.28;
              const row = p(start + index * line.perTheme + optionStart, 0.5, easeOutBack);
              const grow = p(start + index * line.perTheme + optionStart + 0.1, 1.2, easeOutCubic);
              const winner = option.votes === max && local > 3;
              return (
                <li key={option.id} className={winner ? 'cin-winner' : undefined}
                  style={{ opacity: row, transform: `translateX(${u((1 - row) * 8)})`, filter: !winner && local > 3.2 ? 'brightness(.7)' : undefined }}>
                  {option.nomineeId !== null
                    ? <GuestAvatar name={option.label} photoId={option.photoId} compact />
                    : <Trophy size={20} aria-hidden="true" />}
                  <strong>{option.label}</strong>
                  <span className="cin-bar"><i style={{ width: (option.votes / max) * grow * 100 + '%' }} /></span>
                  <span className="cin-count">{Math.round(option.votes * grow)}</span>
                </li>
              );
            })}
          </ol>
        ) : <p className="cin-hint">Nenhum voto neste tema.</p>}
        <p className="cin-theme-foot" style={{ opacity: p(start + index * line.perTheme + 2, 0.6) }}>
          {theme.totalVotes} {theme.totalVotes === 1 ? 'voto' : 'votos'} · relevância {theme.relevanceScore > 0 ? '+' : ''}{theme.relevanceScore}
        </p>
      </div>
    </div>
  );
}
