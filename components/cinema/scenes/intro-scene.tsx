'use client';

import { easeOutBack } from '@/lib/cinema-math';
import { Letters, useCues, useScene, u } from '@/components/cinema/scene-context';

export function IntroScene() {
  const { p, fx, audio, data, t, reduced } = useScene();
  const beams = p(0.4, 2.6);
  const trophy = p(3, 1.1, easeOutBack);
  const date = p(6.4, 0.9);

  useCues([
    { at: 0.15, run: () => { audio.startMusic(); audio.riser(2.9); } },
    { at: 1.2, run: () => fx.flash(0.15) },
    { at: 3, run: () => {
      audio.impact(1.5); audio.fanfare();
      fx.shockwave(0.5, 0.4, '#f4ce85', true); fx.burst(0.5, 0.4, 160, 1.4); fx.shake(1.6); fx.flash(1);
    } },
    { at: 3.5, run: () => { audio.sparkle(14); fx.confetti(70, false); } },
    { at: 4.4, run: () => audio.whoosh(0.8, true, 0.35) },
    { at: 5.4, run: () => fx.fireworksShow(3, 380) },
    { at: 6.4, run: () => audio.chime([0, 7, 12, 16], 0.11, 0.2) },
  ]);

  return (
    <div className="cin-scene cin-intro">
      <div className="cin-beams" aria-hidden="true" style={{ opacity: beams }}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <span key={index} style={{ transform: `rotate(${index * 60 + (reduced ? 0 : t * 9)}deg)` }} />
        ))}
      </div>
      <img className="cin-trophy" src="/trofeu.webp" alt=""
        style={{
          opacity: trophy > 0 ? 1 : 0,
          transform: `translateY(${u(Math.sin(t * 1.6) * 0.5 - 1)}) scale(${0.2 + trophy * 0.8})`,
          filter: `drop-shadow(0 0 ${u(3 + Math.sin(t * 3) * 1.2)} #f4ce85aa)`,
        }} />
      <div className="cin-intro-title">
        <Letters className="cin-intro-line" text="LITTLE HOUSE" start={3.5} />
        <p className="cin-intro-awards" style={{
          opacity: p(4.5, 0.8), letterSpacing: `${0.12 + (1 - p(4.5, 1.4)) * 0.9}em`,
        }}>AWARDS <strong>2026</strong></p>
        <p className="cin-intro-date" style={{ opacity: date }}>
          {data.simulated ? 'Ensaio com dados fictícios' : data.ceremonyLabel ? 'Cerimônia · ' + data.ceremonyLabel : 'A noite dos resultados'}
        </p>
      </div>
    </div>
  );
}
