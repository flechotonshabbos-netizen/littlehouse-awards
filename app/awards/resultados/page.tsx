import { Clock3, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Countdown } from '@/components/countdown';
import { GoldParticles } from '@/components/gold-particles';
import { ResultsCinema } from '@/components/cinema/results-cinema';
import { ResultsView } from '@/components/results-view';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { resultsPath } from '@/lib/awards-paths';
import { callAwards, getSessionHash } from '@/lib/backend';
import { formatCeremonyDate, formatScheduleTime } from '@/lib/schedule';
import { simulateResults } from './actions';

export const dynamic = 'force-dynamic';

export default async function GuestResultsPage({ searchParams }: {
  searchParams: Promise<{ simular?: string; tutorial?: string }>;
}) {
  const session = await getSessionHash();
  if (!session) redirect('/');

  const { simular } = await searchParams;
  const wantsPreview = simular === '1';
  const dashboard = await callAwards('awards_guest_results', { p_session_hash: session, p_preview: wantsPreview });
  if (!dashboard) redirect('/');
  if (dashboard.mode === 'revealed' && wantsPreview) redirect(resultsPath);

  const duels = dashboard.mode === 'locked' ? [] : (await callAwards('awards_duels', { p_session_hash: session }).catch(() => null))?.duels ?? [];
  const queridometro = dashboard.mode === 'locked' ? [] : (await callAwards('awards_queridometro_totals', { p_session_hash: session }).catch(() => null)) ?? [];
  // Histórico do Queridômetro e ações da casa: complementares, a apresentação segue sem eles.
  const social = dashboard.mode === 'revealed' ? await callAwards('awards_cinema_social', { p_session_hash: session }).catch(() => null) : null;
  const revealTime = <time dateTime={dashboard.revealAt}>{formatScheduleTime(dashboard.revealAt)}</time>;

  return (
    <div className="site-page">
      <SiteHeader viewer={dashboard.viewer.name} isOrganizer={dashboard.viewer.isOrganizer} />
      <main className="dashboard">
        {dashboard.mode === 'locked' && (
          <section className="dashboard-hero" aria-labelledby="results-title">
            <GoldParticles hero />
            <div className="dashboard-hero-copy">
              <p className="eyebrow"><Clock3 size={17} aria-hidden="true" /> Aguardando a revelação</p>
              <h1 id="results-title">Resultados</h1>
              <p className="muted">Os resultados oficiais saem em {revealTime}, no horário de Fortaleza.</p>
              <Countdown now={dashboard.now} target={dashboard.revealAt} waiting />
              <form action={simulateResults} className="results-launch">
                <button type="submit" className="button button-gold">
                  <Sparkles size={17} aria-hidden="true" /> Simular resultados
                </button>
              </form>
            </div>
          </section>
        )}
        {dashboard.mode === 'simulated' && (
          <>
            <aside className="theme-card admin-preview guest-preview" aria-label="Dados da simulação">
              <div>
                <p className="eyebrow"><Sparkles size={17} aria-hidden="true" /> Dados fictícios</p>
                <p className="muted">Os temas são os atuais. Votos, saldos, vencedores e rankings desta prévia são simulados.</p>
                <p className="muted">Revelação oficial em {revealTime}, no horário de Fortaleza.</p>
                <Link href={resultsPath} prefetch={false} className="button button-quiet">Fechar simulação</Link>
              </div>
              <Countdown now={dashboard.now} target={dashboard.revealAt} waiting />
            </aside>
            <ResultsView dashboard={dashboard} simulated duels={duels} queridometro={queridometro} />
          </>
        )}
        {dashboard.mode === 'revealed' && (
          <ResultsCinema dashboard={dashboard} duels={duels} queridometro={queridometro} social={social}
            ceremonyLabel={formatCeremonyDate(dashboard.ceremonyDate)}>
            <ResultsView dashboard={dashboard} duels={duels} queridometro={queridometro} social={social} />
          </ResultsCinema>
        )}
      </main>
      <SiteFooter revealAt={dashboard.revealAt} />
    </div>
  );
}
