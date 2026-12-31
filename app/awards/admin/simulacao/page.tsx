import { LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrganizerAccessRefresh } from '@/components/organizer-forms';
import { ResultsCinema } from '@/components/cinema/results-cinema';
import { ResultsView } from '@/components/results-view';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';
import { formatCeremonyDate } from '@/lib/schedule';
import { getOrganizerUnlockHash, organizerPath } from '@/lib/organizer';

export default async function OrganizerPreviewPage() {
  const [session, unlock] = await Promise.all([getSessionHash(), getOrganizerUnlockHash()]);
  if (!session) redirect('/');
  if (!unlock) redirect(organizerPath);

  const preview = await callAwards('awards_organizer_preview', { p_session_hash: session, p_unlock_hash: unlock });
  if (!preview) redirect(organizerPath);

  const [duels, queridometro, social] = await Promise.all([
    callAwards('awards_duels', { p_session_hash: session }).catch(() => null),
    callAwards('awards_queridometro_totals', { p_session_hash: session }).catch(() => null),
    callAwards('awards_cinema_social', { p_session_hash: session }).catch(() => null),
  ]);

  return (
    <div className="site-page">
      <SiteHeader viewer={preview.name} isOrganizer />
      <main className="dashboard">
        <OrganizerAccessRefresh refreshAfterMs={Date.parse(preview.expiresAt) - Date.parse(preview.now)} />
        <aside className="theme-card admin-preview" aria-label="Simulação administrativa">
          <p className="eyebrow"><LockKeyhole size={16} aria-hidden="true" /> Simulação administrativa</p>
          <p className="muted">Prévia com os temas atuais e votos fictícios.</p>
          <Link href={organizerPath} className="button button-quiet">Voltar para Organização</Link>
        </aside>
        <ResultsCinema dashboard={preview} duels={duels?.duels ?? []} queridometro={queridometro ?? []} social={social}
          ceremonyLabel={formatCeremonyDate(preview.ceremonyDate)} simulated>
          <ResultsView dashboard={preview} simulated duels={duels?.duels ?? []} queridometro={queridometro ?? []} social={social} />
        </ResultsCinema>
      </main>
      <SiteFooter revealAt={preview.revealAt} />
    </div>
  );
}
