import { LockKeyhole } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrganizerAccessRefresh } from '@/components/organizer-forms';
import { ResultsView } from '@/components/results-view';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';
import { getOrganizerUnlockHash, organizerPath } from '@/lib/organizer';

export default async function OrganizerPreviewPage() {
  const [session, unlock] = await Promise.all([getSessionHash(), getOrganizerUnlockHash()]);
  if (!session) redirect('/');
  if (!unlock) redirect(organizerPath);

  const preview = await callAwards('awards_organizer_preview', { p_session_hash: session, p_unlock_hash: unlock });
  if (!preview) redirect(organizerPath);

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
        <ResultsView dashboard={preview} simulated />
      </main>
      <SiteFooter revealAt={preview.revealAt} />
    </div>
  );
}
