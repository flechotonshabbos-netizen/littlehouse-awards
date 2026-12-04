import { Clock3, Trophy } from 'lucide-react';
import { redirect } from 'next/navigation';
import { AwardsTutorial } from '@/components/awards-tutorial';
import { Countdown } from '@/components/countdown';
import { GoldParticles } from '@/components/gold-particles';
import { HeroTitle } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { ThemeList } from '@/components/theme-list';
import { ThemeComposer } from '@/components/theme-composer';
import { resultsPath } from '@/lib/awards-paths';
import { callAwards, getSessionHash } from '@/lib/backend';
import { formatScheduleTime } from '@/lib/schedule';
import { themeOfDay } from '@/lib/theme-of-day';
import type { Ballot, ThemeSocialData } from '@/lib/types';

export const dynamic = 'force-dynamic';

function BallotView({ dashboard, social }: { dashboard: Ballot; social: ThemeSocialData | null }) {
  const open = dashboard.phase === 'open';

  return (
    <>
      <section className="dashboard-hero" aria-labelledby="awards-title">
        <GoldParticles hero />
        <div className="dashboard-hero-copy">
          <p className="eyebrow"><Clock3 size={16} aria-hidden="true" /> {open ? 'Votação aberta' : 'Votação encerrada'}</p>
          {open
            ? <HeroTitle key="open" id="awards-title" lead="A votação está" accent="aberta." />
            : <HeroTitle key="waiting" id="awards-title" lead="O palco está" accent="quase pronto." />}
          <p className="muted">
            {open
              ? <>Crie temas e vote nos seus favoritos até <time dateTime={dashboard.closeAt}>{formatScheduleTime(dashboard.closeAt)}</time>, no horário de Fortaleza.</>
              : <>A data da cerimônia e os resultados saem em <time dateTime={dashboard.revealAt}>{formatScheduleTime(dashboard.revealAt)}</time>, no horário de Fortaleza.</>}
          </p>
          <Countdown now={dashboard.now} target={open ? dashboard.closeAt : dashboard.revealAt} waiting={!open} />
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="themes-title">
        <div className="section-heading">
          <div>
            <h2 id="themes-title">Temas da premiação</h2>
            <p className="muted">{open ? 'Escolha uma opção por tema e use as setas para votar na relevância.' : 'Confira seus votos e o saldo de relevância de cada tema.'}</p>
          </div>
          {open && <ThemeComposer participants={dashboard.nominees} />}
        </div>
        {dashboard.themes.length ? (
          <ThemeList themes={dashboard.themes} open={open} participants={dashboard.nominees} social={social}
            featuredId={themeOfDay(dashboard.themes.map((theme) => theme.id), dashboard.now)} />
        ) : (
          <div className="empty-state">
            <div className="section-icon"><Trophy size={24} strokeWidth={1.5} aria-hidden="true" /></div>
            <h3>Nenhum tema publicado</h3>
            <p className="muted">{open ? 'Crie o primeiro tema com suas próprias opções de voto.' : 'A votação terminou sem temas.'}</p>
          </div>
        )}
      </section>
    </>
  );
}

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ tutorial?: string }> }) {
  const sessionHash = await getSessionHash();
  if (!sessionHash) redirect('/');

  const [dashboard, tutorialSeen, social] = await Promise.all([
    callAwards('awards_dashboard', { p_session_hash: sessionHash }),
    callAwards('awards_tutorial_seen', { p_session_hash: sessionHash }),
    // Comentários e reações são complementares: a página continua funcionando sem eles.
    callAwards('awards_theme_social', { p_session_hash: sessionHash }).catch(() => null),
  ]);
  if (!dashboard) redirect('/');
  if (dashboard.phase === 'revealed') {
    const { tutorial } = await searchParams;
    redirect(tutorial === '1' ? resultsPath + '?tutorial=1' : resultsPath);
  }

  return (
    <div className="site-page">
      <SiteHeader viewer={dashboard.viewer.name} isOrganizer={dashboard.viewer.isOrganizer} />
      <main className="dashboard">
        <BallotView dashboard={dashboard} social={social} />
      </main>
      <SiteFooter revealAt={dashboard.revealAt} />
      <AwardsTutorial key={dashboard.viewer.id} viewerId={dashboard.viewer.id} seen={Boolean(tutorialSeen)} phase={dashboard.phase} />
    </div>
  );
}
