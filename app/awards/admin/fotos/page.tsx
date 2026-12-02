import { ImagePlus } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GuestAvatar } from '@/components/guest-avatar';
import { GuestPhotoEditor } from '@/components/guest-photo-controls';
import { Reveal } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';
import { getOrganizerUnlockHash, organizerPath } from '@/lib/organizer';

export default async function InitialPhotosPage() {
  const [session, unlock] = await Promise.all([getSessionHash(), getOrganizerUnlockHash()]);
  if (!session) redirect('/');
  if (!unlock) redirect(organizerPath);

  const [directory, schedule] = await Promise.all([
    callAwards('awards_guest_list', { p_session_hash: session, p_admin: true, p_unlock_hash: unlock }),
    callAwards('awards_public_schedule', {}),
  ]);
  if (!directory) redirect(organizerPath);

  return (
    <div className="site-page">
      <SiteHeader viewer={directory.viewer.name} isOrganizer />
      <main className="dashboard guest-directory">
        <header className="guest-directory-header entrance">
          <Link href={organizerPath} className="button button-quiet">Voltar para Organização</Link>
          <p className="eyebrow"><ImagePlus size={17} aria-hidden="true" /> Organização</p>
          <h1>Fotos iniciais</h1>
          <p className="muted">Defina uma foto inicial para cada convidado. Use JPG, PNG ou WebP de até 3 MB.</p>
        </header>
        <div className="guest-grid">
          {directory.guests.map((guest, index) => (
            <Reveal key={guest.id} className="theme-card guest-card" order={index % 4}>
              <div className="guest-identity">
                <GuestAvatar name={guest.name} photoId={guest.photoId} />
                <h2>{guest.name}</h2>
              </div>
              {guest.canSeed ? <GuestPhotoEditor guestId={guest.id} hasPhoto={Boolean(guest.photoId)} />
                : <p className="byline">O convidado já fez a própria escolha de foto.</p>}
            </Reveal>
          ))}
        </div>
      </main>
      <SiteFooter revealAt={schedule.revealAt} />
    </div>
  );
}
