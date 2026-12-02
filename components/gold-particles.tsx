import type { CSSProperties } from 'react';

const positions = [
  [6, 32], [14, 79], [21, 12], [30, 52], [38, 88], [46, 25], [53, 63],
  [62, 9], [68, 72], [74, 42], [80, 88], [86, 15], [92, 61], [97, 32],
  [3, 92], [18, 57], [51, 82], [89, 39], [9, 16], [26, 91], [35, 33],
  [56, 47], [72, 20], [95, 81],
  [1, 66], [4, 48], [16, 28], [24, 70], [32, 15], [41, 65], [44, 94],
  [49, 7], [59, 86], [64, 52], [67, 95], [76, 8], [78, 58], [83, 36],
  [87, 73], [90, 17], [94, 47], [98, 91], [27, 40], [36, 73],
] as const;

export function GoldParticles({ hero = false }: { hero?: boolean }) {
  return (
    <div className={hero ? 'gold-particles gold-particles-hero' : 'gold-particles'} aria-hidden="true">
      {positions.map(([left, top], index) => (
        <span
          key={left}
          style={{
            left: left + '%',
            top: top + '%',
            '--particle-size': index % 4 === 0 ? '3px' : '2px',
            '--particle-duration': 1600 + (index % 7) * 200 + 'ms',
            '--particle-delay': -(index * 373) + 'ms',
            '--particle-drift': (index % 2 === 0 ? 14 : -12) + 'px',
          } as CSSProperties}
        />
      ))}
    </div>
  );
}
