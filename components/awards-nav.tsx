'use client';

import { CircleHelp, Ellipsis, Heart, House, Settings, Swords, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { awardsPath, resultsPath } from '@/lib/awards-paths';
import { duelsPath } from '@/lib/duels';
import { guestsPath } from '@/lib/guest-photos';

const queridometroPath = '/awards/queridometro';

export function AwardsNav({ organizerHref }: { organizerHref?: string }) {
  const pathname = usePathname();
  const more = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !more.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  return (
    <nav className="viewer-nav" aria-label="Menu da premiação">
      <div className="viewer-nav-side viewer-nav-start">
        <Link className="viewer-nav-home" href={awardsPath} prefetch={false}
          aria-current={pathname === awardsPath ? 'page' : undefined}>
          <House aria-hidden="true" />
          <span>Início</span>
        </Link>
        <Link id="tutorial-guests" href={guestsPath} prefetch={false}
          aria-current={pathname === guestsPath ? 'page' : undefined}>
          <Users aria-hidden="true" />
          <span>Convidados</span>
        </Link>
        <Link href={duelsPath} prefetch={false} aria-current={pathname === duelsPath ? 'page' : undefined}>
          <Swords aria-hidden="true" />
          <span>Duelos</span>
        </Link>
      </div>
      <Link className="viewer-nav-results" href={resultsPath} prefetch={false}
        aria-current={pathname === resultsPath ? 'page' : undefined}>
        <Trophy aria-hidden="true" />
        <span>Resultados</span>
      </Link>
      <div className="viewer-nav-side">
        <Link href={queridometroPath} prefetch={false} aria-current={pathname === queridometroPath ? 'page' : undefined}>
          <Heart aria-hidden="true" />
          <span className="viewer-nav-desktop-label">Queridômetro</span>
          <span className="viewer-nav-mobile-label">Queridos</span>
        </Link>
        <div className="viewer-nav-more" ref={more}>
          <button type="button" className="viewer-nav-more-button" aria-expanded={menuOpen} aria-controls="viewer-nav-menu"
            onClick={() => setMenuOpen(!menuOpen)}>
            <Ellipsis aria-hidden="true" />
            <span>Mais</span>
          </button>
          {menuOpen && (
            <div className="viewer-nav-menu" id="viewer-nav-menu">
              <Link href={awardsPath + '?tutorial=1'} prefetch={false}>
                <CircleHelp aria-hidden="true" />
                <span>Tutorial</span>
              </Link>
              {organizerHref && (
                <Link href={organizerHref} prefetch={false}
                  aria-current={pathname === organizerHref || pathname.startsWith(organizerHref + '/') ? 'page' : undefined}>
                  <Settings aria-hidden="true" />
                  <span>Configurações</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
