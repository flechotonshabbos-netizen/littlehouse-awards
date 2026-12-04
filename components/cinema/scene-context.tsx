'use client';

import { createContext, useContext, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { CinemaAudio } from '@/lib/cinema-audio';
import type { FxEngine } from '@/lib/cinema-fx';
import { clamp01, easeInOutCubic, easeOutCubic, lerp } from '@/lib/cinema-math';
import type { CinemaData } from '@/lib/cinema-timeline';

export type SceneApi = {
  t: number;
  fx: FxEngine;
  audio: CinemaAudio;
  reduced: boolean;
  data: CinemaData;
  finish: () => void;
  // Progresso de 0 a 1 de uma animação que começa em `start` e dura `duration` segundos.
  p: (start: number, duration: number, ease?: (x: number) => number) => number;
};

const SceneContext = createContext<SceneApi | null>(null);

export function SceneProvider({ value, children }: { value: SceneApi; children: ReactNode }) {
  return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>;
}

export function useScene() {
  const scene = useContext(SceneContext);
  if (!scene) throw new Error('Cena fora do palco da apresentação.');
  return scene;
}

export function makeProgress(t: number, reduced: boolean) {
  return (start: number, duration: number, ease: (x: number) => number = easeOutCubic) => {
    if (reduced) return t >= start ? 1 : 0;
    return ease(clamp01((t - start) / duration));
  };
}

// Converte unidades do palco (1u = 1% da largura de uma tela 16:9) em CSS.
export const u = (value: number) => `calc(var(--u) * ${value})`;

type Cue = { at: number; run: () => void };

// Dispara cada ação uma única vez quando o relógio da cena passa do instante indicado.
export function useCues(cues: Cue[]) {
  const { t } = useScene();
  const fired = useRef(new Set<number>());
  const latest = useRef(cues);
  latest.current = cues;

  useEffect(() => {
    latest.current.forEach((cue, index) => {
      if (t >= cue.at && !fired.current.has(index)) {
        fired.current.add(index);
        // Evita disparar cues antigos se o relógio pulou muito (ex.: aba em segundo plano).
        if (t - cue.at < 1.5) cue.run();
      }
    });
  }, [t]);
}

export function Letters({ text, start, stagger = 0.045, className, from = 'below' }: {
  text: string; start: number; stagger?: number; className?: string; from?: 'below' | 'scale';
}) {
  const { p, reduced } = useScene();
  return (
    <span className={className} aria-label={text}>
      {[...text].map((letter, index) => {
        const progress = p(start + index * stagger, 0.55, (x) => 1 - (1 - x) ** 4);
        const transform = reduced ? undefined : from === 'scale'
          ? `scale(${1 + (1 - progress) * 2.2})`
          : `translateY(${(1 - progress) * 0.9}em) rotate(${(1 - progress) * 8}deg)`;
        return (
          <span key={index} aria-hidden="true" className="cin-letter"
            style={{ opacity: progress, transform, filter: reduced || progress >= 1 ? undefined : `blur(${(1 - progress) * 10}px)` }}>
            {letter === ' ' ? ' ' : letter}
          </span>
        );
      })}
    </span>
  );
}

export function SceneTitle({ kicker, title, start = 0, settleAt }: { kicker?: string; title: string; start?: number; settleAt?: number }) {
  const { p, reduced } = useScene();
  const enter = p(start, 0.7, (x) => 1 - (1 - x) ** 5);
  const settle = settleAt === undefined ? 0 : p(settleAt, 0.8, easeInOutCubic);
  // Entra grande no centro e, quando `settleAt` é informado, sobe e encolhe para o topo.
  const top = settleAt === undefined ? 4 : lerp(19, 2.2, settle);
  const scale = reduced ? 1 - settle * 0.5 : (1 + (1 - enter) * 1.6) * (1 - settle * 0.5);
  return (
    <div className="cin-title" style={{
      opacity: enter, top: u(top), transform: `scale(${scale})`,
      filter: reduced || enter >= 1 ? undefined : `blur(${(1 - enter) * 14}px)`,
    }}>
      {kicker && <p className="cin-kicker">{kicker}</p>}
      <h2>{title}</h2>
    </div>
  );
}
