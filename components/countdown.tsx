'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

function remainingSeconds(milliseconds: number) {
  return Math.max(0, Math.ceil(milliseconds / 1000));
}

export function Countdown({ target, now, waiting }: { target: string; now: string; waiting: boolean }) {
  const router = useRouter();
  const duration = Date.parse(target) - Date.parse(now);
  const [seconds, setSeconds] = useState(() => remainingSeconds(duration));

  useEffect(() => {
    const start = performance.now();
    let lastRefresh = start;

    function tick() {
      const current = performance.now();
      const left = remainingSeconds(duration - (current - start));
      setSeconds(left);
      if (!document.hidden && current - lastRefresh >= (left === 0 ? 2500 : 30000)) {
        lastRefresh = current;
        router.refresh();
      }
    }

    tick();
    const interval = window.setInterval(tick, 750);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [duration, router]);

  const values = [
    ['Dias', Math.floor(seconds / 86400)],
    ['Horas', Math.floor(seconds / 3600) % 24],
    ['Min', Math.floor(seconds / 60) % 60],
    ['Seg', seconds % 60],
  ] as const;

  return (
    <div className="countdown">
      <p>{waiting ? 'Tempo até a revelação' : 'Tempo até o fim da votação'}</p>
      <div className="timer" role="timer">
        {values.map(([label, value]) => (
          <div key={label}>
            <strong>{String(value).padStart(2, '0')}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
