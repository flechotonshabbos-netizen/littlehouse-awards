import { LockKeyhole, LogOut, Sparkle } from 'lucide-react';
import Link from 'next/link';
import { signOut } from '@/app/actions';
import { organizerPath } from '@/lib/organizer';
import { formatScheduleTime } from '@/lib/schedule';

export function SiteHeader({ viewer, isOrganizer = false }: { viewer?: string; isOrganizer?: boolean }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href={viewer ? '/awards' : '/'} prefetch={false} className="wordmark" aria-label="Little House Awards">
          <span className="wordmark-mark"><Sparkle size={19} strokeWidth={1.45} aria-hidden="true" /></span>
          <span>Little House <small>Awards</small></span>
        </Link>

        {viewer ? (
          <form action={signOut} className="viewer-menu">
            {isOrganizer && <Link href={organizerPath} prefetch={false} className="organizer-link">Organização</Link>}
            <span>{viewer}</span>
            <button className="icon-button" type="submit" title="Sair" aria-label="Sair">
              <LogOut size={17} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <span className="access-label">
            <LockKeyhole size={14} strokeWidth={1.6} aria-hidden="true" />
            Área de convidados
          </span>
        )}
      </div>
    </header>
  );
}

export function SiteFooter({ revealAt }: { revealAt?: string }) {
  return (
    <footer className="site-footer">
      <span>Little House © 2026</span>
      {revealAt && (
        <span className="footer-reveal">
          <Sparkle size={13} aria-hidden="true" />
          <span>Revelação em <time dateTime={revealAt}>{formatScheduleTime(revealAt)}</time></span>
        </span>
      )}
    </footer>
  );
}
