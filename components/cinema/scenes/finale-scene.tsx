'use client';

import { useEffect } from 'react';
import { Letters, useCues, useScene } from '@/components/cinema/scene-context';
import { easeOutBack } from '@/lib/cinema-math';

export function FinaleScene() {
  const { p, fx, audio, finish, t, reduced } = useScene();

  useCues([
    { at: 0.1, run: () => { audio.impact(1.6); audio.fanfare(); audio.applause(7); fx.confetti(220, true); fx.flash(0.8); fx.shake(1.4); fx.shockwave(0.5, 0.45, '#ffe8a8', true); } },
    { at: 1.6, run: () => fx.confetti(140, false) },
    { at: 3.2, run: () => audio.chime([0, 4, 7, 12, 16], 0.1, 0.2) },
  ]);

  // Mantém os fogos até a pessoa sair da apresentação.
  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      fx.firework(undefined, undefined, Math.random() < 0.3);
      if (Math.random() < 0.3) fx.sparks(Math.random(), 0.9, 16);
    }, 650);
    return () => window.clearInterval(timer);
  }, [fx, reduced]);

  const button = p(3.4, 0.7, easeOutBack);
  return (
    <div className="cin-scene cin-finale">
      <Letters className="cin-finale-title" text="OBRIGADO!" start={0.4} from="scale" stagger={0.09} />
      <p className="cin-intro-awards" style={{ opacity: p(1.8, 0.8) }}>Little House <strong>Awards 2026</strong></p>
      <p className="cin-intro-date" style={{ opacity: p(2.4, 0.8) }}>Até a próxima edição.</p>
      <button type="button" className="button button-gold cin-finish" onClick={finish}
        style={{ opacity: button, transform: `scale(${0.7 + button * 0.3})`, pointerEvents: t > 3.4 ? 'auto' : 'none' }}>
        Ver todos os resultados
      </button>
    </div>
  );
}
