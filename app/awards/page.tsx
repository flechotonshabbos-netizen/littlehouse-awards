import { CalendarDays, Clock3, Sparkle, Trophy } from 'lucide-react';
import { redirect } from 'next/navigation';
import { HighlightVote, ThemeAuthor, ThemeVote } from '@/components/ballots';
import { AwardsTutorial } from '@/components/awards-tutorial';
import { Countdown } from '@/components/countdown';
import { GuestAvatar } from '@/components/guest-avatar';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { ThemeComposer } from '@/components/theme-composer';
import { callAwards, getSessionHash } from '@/lib/backend';
import { formatCeremonyDate, formatScheduleTime } from '@/lib/schedule';
import type { Ballot, Results } from '@/lib/types';
import { OptionLabel } from '@/components/option-label';

export const dynamic = 'force-dynamic';

function BallotView({ dashboard }: { dashboard: Ballot }) {
  const open = dashboard.phase === 'open';

  return (
    <>
      <section className="dashboard-hero entrance" aria-labelledby="awards-title">
        <div className="dashboard-hero-copy">
          <p className="eyebrow"><Clock3 size={16} aria-hidden="true" /> {open ? 'Votação aberta' : 'Votação encerrada'}</p>
          <h1 id="awards-title">{open ? <>A votação está <em>aberta.</em></> : <>O palco está <em>quase pronto.</em></>}</h1>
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
            <p className="muted">{open ? 'Escolha uma opção por tema.' : 'Confira os votos que você registrou.'}</p>
          </div>
          {open && <ThemeComposer participants={dashboard.nominees} />}
        </div>
        {dashboard.themes.length ? (
          <div className="theme-grid">
            {dashboard.themes.map((theme) => <ThemeVote key={theme.id} theme={theme} open={open} />)}
          </div>
        ) : (
          <div className="empty-state">
            <div className="section-icon"><Trophy size={24} strokeWidth={1.5} aria-hidden="true" /></div>
            <h3>Nenhum tema publicado</h3>
            <p className="muted">{open ? 'Crie o primeiro tema com suas próprias opções de voto.' : 'A votação terminou sem temas.'}</p>
          </div>
        )}
      </section>

      <HighlightVote themes={dashboard.themes} selected={dashboard.highlightThemeId} open={open} />
    </>
  );
}

function ResultsView({ dashboard }: { dashboard: Results }) {
  return (
    <>
      <section className="dashboard-hero result-hero entrance" aria-labelledby="awards-title">
        <div className="dashboard-hero-copy">
          <p className="eyebrow"><Sparkle size={17} aria-hidden="true" /> Resultados revelados</p>
          <h1 id="awards-title">Os escolhidos <em>da casa.</em></h1>
          <div className="ceremony">
            <CalendarDays size={22} strokeWidth={1.55} aria-hidden="true" />
            <div>
              <span>Cerimônia</span>
              <time dateTime={dashboard.ceremonyDate}>{formatCeremonyDate(dashboard.ceremonyDate)}</time>
            </div>
          </div>
        </div>
      </section>

      <section className="dashboard-section result-section entrance" aria-labelledby="ranking-title">
        <div className="section-heading">
          <div>
            <h2 id="ranking-title">Ranking da casa</h2>
            <p className="muted">Convidados com mais temas vencidos.</p>
          </div>
        </div>
        {dashboard.ranking.length ? (
          <ol className="ranking">
            {dashboard.ranking.map((person) => (
              <li key={person.id}>
                <span className="rank-position" aria-label={person.position + 'º lugar'}>{person.position}º</span>
                <strong>{person.name}</strong>
                <span>{person.wins} {person.wins === 1 ? 'tema vencido' : 'temas vencidos'}</span>
              </li>
            ))}
          </ol>
        ) : <p className="empty-state muted">Nenhum convidado venceu um tema.</p>}
      </section>

      <section className="dashboard-section result-section entrance" aria-labelledby="relevant-title">
        <div className="section-heading">
          <div>
            <h2 id="relevant-title">Temas mais relevantes</h2>
            <p className="muted">Resultados dos temas, ordenados pelos votos de destaque.</p>
          </div>
        </div>
        {dashboard.results.length ? (
          <div className="theme-grid">
            {dashboard.results.map((theme) => (
              <article className="theme-card result-card" key={theme.id}>
                {theme.highlightPosition !== null && (
                  <p className="result-highlight"><Sparkle size={16} aria-hidden="true" /> {theme.highlightPosition}º em relevância</p>
                )}
                <h3>{theme.title}</h3>
                {theme.description && <p className="theme-description">{theme.description}</p>}
                <ThemeAuthor name={theme.author} photoId={theme.authorPhotoId} />
                {theme.winners.length ? (
                  <ul className="winners" aria-label={theme.winners.length > 1 ? 'Vencedores empatados' : 'Vencedor'}>
                    {theme.winners.map((winner) => (
                      <li key={winner.id}>
                        {winner.nomineeId !== null
                          ? <GuestAvatar name={winner.label} photoId={winner.photoId} compact />
                          : <Trophy size={17} aria-hidden="true" />}
                        <strong><OptionLabel option={winner} /></strong>
                        <span>{winner.votes} {winner.votes === 1 ? 'voto' : 'votos'}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="muted">Sem vencedor.</p>}
                <p className="result-count">{theme.totalVotes} na categoria · {theme.highlightVotes} de relevância</p>
              </article>
            ))}
          </div>
        ) : <p className="empty-state muted">Nenhum tema publicado.</p>}
      </section>
    </>
  );
}

export default async function AwardsPage() {
  const sessionHash = await getSessionHash();
  if (!sessionHash) redirect('/');

  const [dashboard, tutorialSeen] = await Promise.all([
    callAwards('awards_dashboard', { p_session_hash: sessionHash }),
    callAwards('awards_tutorial_seen', { p_session_hash: sessionHash }),
  ]);
  if (!dashboard) redirect('/');

  return (
    <div className="site-page">
      <SiteHeader viewer={dashboard.viewer.name} isOrganizer={dashboard.viewer.isOrganizer} />
      <main className="dashboard">
        {dashboard.phase === 'revealed' ? <ResultsView dashboard={dashboard} /> : <BallotView dashboard={dashboard} />}
      </main>
      <SiteFooter revealAt={dashboard.revealAt} />
      <AwardsTutorial key={dashboard.viewer.id} viewerId={dashboard.viewer.id} seen={Boolean(tutorialSeen)} phase={dashboard.phase} />
    </div>
  );
}
