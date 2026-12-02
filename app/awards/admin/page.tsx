import { LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrganizerScheduleForm, OrganizerThemeManager, OrganizerUnlockForm } from '@/components/organizer-forms';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';
import { organizerPhotosPath } from '@/lib/guest-photos';
import { getOrganizerUnlockHash, organizerPath, organizerPreviewPath } from '@/lib/organizer';
import { toScheduleInput } from '@/lib/schedule';
import type { OrganizerTheme } from '@/lib/types';

export default async function OrganizerPage() {
  const session = await getSessionHash();
  if (!session) redirect('/');

  const access = await callAwards('awards_organizer_schedule', {
    p_session_hash: session,
    p_unlock_hash: await getOrganizerUnlockHash(),
  });
  if (!access) redirect('/awards');

  const unlocked = access.status === 'unlocked';
  let themes: OrganizerTheme[] | null = null;
  if (unlocked) {
    const unlock = await getOrganizerUnlockHash();
    if (!unlock) redirect(organizerPath);
    themes = await callAwards('awards_organizer_themes', {
      p_session_hash: session,
      p_unlock_hash: unlock,
    });
    if (!themes) redirect(organizerPath);
  }

  const revealAt = unlocked ? access.revealAt : (await callAwards('awards_public_schedule', {})).revealAt;
  const now = unlocked ? Date.parse(access.now) : 0;
  const milestones = unlocked ? [access.closeAt, access.revealAt].map(Date.parse) : [];
  const refreshAfterMs = unlocked
    ? Math.min(Date.parse(access.expiresAt), ...milestones.filter((time) => time > now)) - now
    : 0;

  return (
    <div className="site-page">
      <SiteHeader viewer={access.name} isOrganizer />
      <main className="dashboard">
        <section className="theme-card admin-panel entrance" aria-labelledby="organization-title">
          <Link href="/awards" className="button button-quiet">Voltar para a votação</Link>
          <p className="eyebrow"><LockKeyhole size={17} aria-hidden="true" /> Acesso administrativo</p>
          <h1 id="organization-title">{unlocked ? 'Datas da premiação' : 'Organização'}</h1>
          <p className="muted">{unlocked
            ? 'Os horários são de Fortaleza. A data da cerimônia só aparece para os convidados depois da revelação.'
            : 'Digite sua senha de administrador para liberar o painel por 15 minutos.'}</p>
          {unlocked ? (
            <>
              <OrganizerScheduleForm
                ceremonyDate={access.ceremonyDate}
                closeAt={toScheduleInput(access.closeAt)}
                revealAt={toScheduleInput(access.revealAt)}
                closeFixed={now >= Date.parse(access.closeAt)}
                revealFixed={now >= Date.parse(access.revealAt)}
                refreshAfterMs={refreshAfterMs}
              />
              <OrganizerThemeManager
                themes={themes ?? []}
                canDelete={now < Date.parse(access.closeAt)}
              />
              <div className="admin-links">
                <Link href={organizerPreviewPath} prefetch={false} className="button button-outline">Simular resultados</Link>
                <Link href={organizerPhotosPath} className="button button-outline">Fotos iniciais</Link>
              </div>
            </>
          ) : <OrganizerUnlockForm />}
        </section>
      </main>
      <SiteFooter revealAt={revealAt} />
    </div>
  );
}
