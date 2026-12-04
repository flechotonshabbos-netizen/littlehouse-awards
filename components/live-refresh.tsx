'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

// Atualiza os dados do servidor enquanto a aba está visível, para acompanhar votos ao vivo.
export function LiveRefresh({ interval, active = true }: { interval: number; active?: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) router.refresh();
    }, interval);
    return () => window.clearInterval(timer);
  }, [router, interval, active]);

  return null;
}
