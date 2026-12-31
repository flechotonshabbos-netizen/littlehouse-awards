'use client';

import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { SceneTitle, u, useCues, useScene } from '@/components/cinema/scene-context';
import { easeInOutCubic, easeOutBack, easeOutExpo, lerp, pt } from '@/lib/cinema-math';
import { emojiColors, queridometroStats, queridoNumbersTimeline } from '@/lib/cinema-social';
import { queridometroOptions } from '@/lib/types';

// Notas fixas por emoji, fora de ordem para não soar como escala subindo.
const pitches = [0, 3, -2, 5, 1, -3, 4, 2];

// Abertura do Queridômetro: os 8 emojis entram em espiral e pousam numa grade com seus totais.
export function QueridometroScene() {
  const { p, data, audio, fx, t } = useScene();
  const line = queridoNumbersTimeline();
  const stats = useMemo(() => queridometroStats(data), [data]);
  const summary = [
    { label: 'emojis distribuídos', value: stats.total },
    ...(stats.days.length ? [
      { label: stats.days.length === 1 ? 'dia de votação' : 'dias de votação', value: stats.days.length },
      { label: 'pessoas por dia, em média', value: Math.round(stats.avgGivers * 10) / 10 },
    ] : []),
  ];

  useCues([
    { at: 0.1, run: () => { audio.heartbeat(); fx.shockwave(0.5, 0.25, '#ff4d6d'); } },
    { at: 0.9, run: () => audio.heartbeat(0.6) },
    ...queridometroOptions.map((option, index) => ({
      at: line.cardAt(index) + 0.9,
      run: () => {
        audio.pop(pitches[index]);
        fx.emojiBurst(0.5, 0.5, [option.emoji], 6, 0.6);
      },
    })),
    ...queridometroOptions.flatMap((_, index) => Array.from({ length: 5 }, (__, tick) => ({
      at: line.cardAt(index) + 1 + tick * 0.12, run: () => audio.tick(0, 0.08),
    }))),
    { at: line.summaryAt, run: () => {
      audio.impact(1.1); audio.chime([0, 7, 12], 0, 0.16);
      fx.shockwave(0.5, 0.82, '#f4ce85', true); fx.shake(0.8);
      fx.emojiRain(queridometroOptions.map((option) => option.emoji), 40);
    } },
  ]);

  return (
    <div className="cin-scene cin-qn">
      <SceneTitle kicker="Queridômetro" title="O termômetro da casa" settleAt={line.titleEnd - 0.2} />
      <div className="cin-qn-grid">
        {queridometroOptions.map((option, index) => {
          const at = line.cardAt(index);
          const fly = p(at, 1.1, easeInOutCubic);
          const land = p(at + 0.85, 0.5, easeOutBack);
          const roll = p(at + 0.95, 1.3, easeOutExpo);
          const angle = (index / 8) * Math.PI * 2 + t * 2.4;
          const radius = (1 - fly) * 38;
          const value = stats.totals[option.id];
          const style = {
            '--qc': emojiColors[option.id],
            opacity: fly > 0 ? Math.min(1, fly * 2) : 0,
            transform: `translate(${u(Math.cos(angle) * radius)}, ${u(Math.sin(angle) * radius * 0.6)}) rotate(${(1 - fly) * 300}deg) scale(${lerp(0.3, 1, fly) * (0.9 + land * 0.1)})`,
          } as CSSProperties;
          return (
            <div key={option.id} className={'cin-qn-card' + (value ? '' : ' cin-qn-empty')} style={style}>
              <span className="cin-qn-emoji" style={{ transform: `scale(${1 + Math.max(0, Math.sin((t - at - 0.9) * 9)) * 0.15 * (1 - roll)})` }}>{option.emoji}</span>
              <strong>{pt(Math.round(value * roll))}</strong>
              <span>{option.label}</span>
            </div>
          );
        })}
      </div>
      <div className="cin-qn-summary">
        {summary.map((item, index) => {
          const at = line.summaryAt + index * 0.35;
          const enter = p(at, 0.6, easeOutBack);
          const roll = p(at + 0.1, 1.4, easeOutExpo);
          const shown = Number.isInteger(item.value) ? pt(Math.round(item.value * roll)) : (item.value * roll).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
          return (
            <p key={item.label} style={{ opacity: enter, transform: `translateY(${u((1 - enter) * 3)})` }}>
              <b>{shown}</b> {item.label}
            </p>
          );
        })}
      </div>
    </div>
  );
}
