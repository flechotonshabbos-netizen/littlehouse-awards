import { Users } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GuestAvatar } from '@/components/guest-avatar';
import { GuestNameEditor } from '@/components/guest-name-editor';
import { GuestPhotoEditor } from '@/components/guest-photo-controls';
import { GuestSlapControl, GuestSlapStatus } from '@/components/guest-slaps';
import { Reveal } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';
import { formatActionCount, guestActions } from '@/lib/guest-slaps';

export default async function GuestsPage() {
  const session = await getSessionHash();
  if (!session) redirect('/');

  const [directory, schedule] = await Promise.all([
    callAwards('awards_guest_list', { p_session_hash: session, p_admin: false, p_unlock_hash: null }),
    callAwards('awards_public_schedule', {}),
  ]);
  if (!directory) redirect('/');

  return (
    <div className="site-page">
      <SiteHeader viewer={directory.viewer.name} isOrganizer={directory.viewer.isOrganizer} />
      <main className="dashboard guest-directory">
        <header className="guest-directory-header entrance">
          <Link href="/awards" className="button button-quiet">Voltar para a premiação</Link>
          <p className="eyebrow"><Users size={17} aria-hidden="true" /> Little House Awards</p>
          <h1>Convidados</h1>
          <p className="muted">Edite seu perfil e mande tapas, dedos do meio, beijos, chutes e abraços anônimos para os seus amigos.</p>
          <GuestSlapStatus viewerId={directory.viewer.id} />
        </header>
        <div className="guest-grid">
          {directory.guests.map((guest, index) => {
            const own = guest.id === directory.viewer.id;
            return (
              <Reveal key={guest.id} className={'theme-card guest-card' + (own ? ' guest-card-own' : '')} order={index % 4}>
                <div className="guest-identity">
                  <GuestAvatar name={guest.name} photoId={guest.photoId} />
                  <div>
                    <h2>{guest.name}</h2>
                    {own && <p className="byline">Meu perfil</p>}
                    {own && (
                      <p className="byline">
                        {guestActions.filter(({ id }) => guest.actionCounts[id]).map(({ id, emoji }) => emoji + ' ' + formatActionCount(id, guest.actionCounts[id] ?? 0)).join(' · ') || 'Nada recebido ainda'}
                      </p>
                    )}
                  </div>
                </div>
                {own ? (
                  <div className="profile-controls">
                    <GuestNameEditor currentName={guest.name} />
                    <GuestPhotoEditor hasPhoto={Boolean(guest.photoId)} />
                  </div>
                ) : (
                  <GuestSlapControl viewerId={directory.viewer.id} guestId={guest.id} name={guest.name} counts={guest.actionCounts} />
                )}
              </Reveal>
            );
          })}
        </div>
      </main>
      <SiteFooter revealAt={schedule.revealAt} />
    </div>
  );
}
