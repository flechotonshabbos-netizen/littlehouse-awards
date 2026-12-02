import { CalendarDays, Sparkle, Trophy } from 'lucide-react';
import { GoldParticles } from '@/components/gold-particles';
import { GuestAvatar } from '@/components/guest-avatar';
import { HouseRanking } from '@/components/house-ranking';
import { OptionLabel } from '@/components/option-label';
import { HeroTitle, ResultsLights, Reveal } from '@/components/site-motion';
import { formatCeremonyDate } from '@/lib/schedule';
import type { AwardsResults } from '@/lib/types';

type ResultsViewProps = {
  dashboard: Omit<AwardsResults, 'ceremonyDate'> & { ceremonyDate?: string };
  simulated?: boolean;
};

export function ResultsView({ dashboard, simulated = false }: ResultsViewProps) {
  return (
    <>
      <ResultsLights />
      <section className="dashboard-hero result-hero" aria-labelledby="awards-title">
        <GoldParticles hero />
        <div className="dashboard-hero-copy">
          <p className="eyebrow"><Sparkle size={17} aria-hidden="true" /> {simulated ? 'Simulação de resultados' : 'Resultados revelados'}</p>
          <HeroTitle id="awards-title" lead="Os escolhidos" accent="da casa." />
          {dashboard.ceremonyDate && <div className="ceremony">
            <CalendarDays size={22} strokeWidth={1.55} aria-hidden="true" />
            <div>
              <span>Cerimônia</span>
              <time dateTime={dashboard.ceremonyDate}>{formatCeremonyDate(dashboard.ceremonyDate)}</time>
            </div>
          </div>}
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="ranking-title">
        <div className="section-heading">
          <div>
            <h2 id="ranking-title">Ranking da casa</h2>
            <p className="muted">Convidados com mais temas vencidos.</p>
          </div>
        </div>
        <HouseRanking ranking={dashboard.ranking} />
      </section>

      <section className="dashboard-section" aria-labelledby="most-voted-title">
        <div className="section-heading">
          <div>
            <h2 id="most-voted-title">Convidados mais votados</h2>
            <p className="muted">Total de votos que cada convidado recebeu em todas as categorias.</p>
          </div>
        </div>
        {dashboard.mostVoted.length ? (
          <ol className="ranking ranking-other-places" role="list" aria-labelledby="most-voted-title">
            {dashboard.mostVoted.map((person, index) => (
              <Reveal as="li" key={person.id} order={index % 4}>
                <span className="rank-position" aria-label={person.votes ? person.position + 'º lugar' : undefined}>
                  {person.votes ? person.position + 'º' : <span aria-hidden="true">—</span>}
                </span>
                <GuestAvatar name={person.name} photoId={person.photoId} compact />
                <strong>{person.name}</strong>
                <span>{person.votes} {person.votes === 1 ? 'voto' : 'votos'}</span>
              </Reveal>
            ))}
          </ol>
        ) : <p className="empty-state muted">Nenhum convidado no ranking.</p>}
      </section>

      <section className="dashboard-section" aria-labelledby="relevant-title">
        <div className="section-heading">
          <div>
            <h2 id="relevant-title">Temas mais relevantes</h2>
            <p className="muted">Temas ordenados pelo saldo de relevância.</p>
          </div>
        </div>
        {dashboard.results.length ? (
          <div className="theme-grid">
            {dashboard.results.map((theme, index) => (
              <Reveal className="theme-card result-card" key={theme.id} order={index % 4}>
                {theme.relevancePosition !== null && (
                  <p className="result-highlight"><Sparkle size={16} aria-hidden="true" /> {theme.relevancePosition}º em relevância</p>
                )}
                <h3>{theme.title}</h3>
                {theme.description && <p className="theme-description">{theme.description}</p>}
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
                <p className="result-count">{theme.totalVotes} {theme.totalVotes === 1 ? 'voto' : 'votos'} na categoria · Saldo de relevância {theme.relevanceScore}</p>
              </Reveal>
            ))}
          </div>
        ) : <p className="empty-state muted">Nenhum tema publicado.</p>}
      </section>
    </>
  );
}
