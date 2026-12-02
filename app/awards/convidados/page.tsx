import { Users } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GuestAvatar } from '@/components/guest-avatar';
import { GuestNameEditor } from '@/components/guest-name-editor';
import { GuestPhotoEditor, GuestPhotoLike } from '@/components/guest-photo-controls';
import { Reveal } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';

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
          <p className="muted">Edite seu perfil e curta as fotos dos seus amigos.</p>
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
                    {own && guest.photoId && <p className="byline">{guest.likeCount} {guest.likeCount === 1 ? 'curtida' : 'curtidas'}</p>}
                  </div>
                </div>
                {own ? (
                  <div className="profile-controls">
                    <GuestNameEditor currentName={guest.name} />
                    <GuestPhotoEditor hasPhoto={Boolean(guest.photoId)} />
                  </div>
                ) : guest.photoId ? (
                  <GuestPhotoLike name={guest.name} photoId={guest.photoId} liked={guest.liked} count={guest.likeCount} />
                ) : null}
              </Reveal>
            );
          })}
        </div>
      </main>
      <SiteFooter revealAt={schedule.revealAt} />
    </div>
  );
}
