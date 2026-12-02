'use client';

import { CircleHelp, House, Settings, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { awardsPath, resultsPath } from '@/lib/awards-paths';
import { guestsPath } from '@/lib/guest-photos';

export function AwardsNav({ organizerHref }: { organizerHref?: string }) {
  const pathname = usePathname();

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
      </div>
      <Link className="viewer-nav-results" href={resultsPath} prefetch={false}
        aria-current={pathname === resultsPath ? 'page' : undefined}>
        <Trophy aria-hidden="true" />
        <span>Resultados</span>
      </Link>
      <div className="viewer-nav-side">
        <Link href={awardsPath + '?tutorial=1'} prefetch={false} aria-label="Ver tutorial">
          <CircleHelp aria-hidden="true" />
          <span className="viewer-nav-desktop-label">Ver tutorial</span>
          <span className="viewer-nav-mobile-label">Tutorial</span>
        </Link>
        {organizerHref && (
          <Link className="viewer-nav-organizer" href={organizerHref} prefetch={false}
            aria-current={pathname === organizerHref || pathname.startsWith(organizerHref + '/') ? 'page' : undefined}>
            <Settings aria-hidden="true" />
            <span>Organização</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
