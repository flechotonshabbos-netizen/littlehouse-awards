'use client';

import { CircleHelp, House, Settings, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { guestsPath } from '@/lib/guest-photos';

const awardsPath = '/awards';

export function AwardsNav({ organizerHref }: { organizerHref?: string }) {
  const pathname = usePathname();

  return (
    <nav className="viewer-nav" aria-label="Menu da premiação">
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
      <Link href={awardsPath + '?tutorial=1'} prefetch={false} aria-label="Ver tutorial">
        <CircleHelp aria-hidden="true" />
        <span className="viewer-nav-desktop-label">Ver tutorial</span>
        <span className="viewer-nav-mobile-label">Tutorial</span>
      </Link>
      {organizerHref && (
        <Link href={organizerHref} prefetch={false}
          aria-current={pathname === organizerHref || pathname.startsWith(organizerHref + '/') ? 'page' : undefined}>
          <Settings aria-hidden="true" />
          <span>Organização</span>
        </Link>
      )}
    </nav>
  );
}
