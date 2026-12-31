import { CalendarDays, ChevronDown, Sparkle, Trophy } from 'lucide-react';
import { GoldParticles } from '@/components/gold-particles';
import { GuestAvatar } from '@/components/guest-avatar';
import { HouseRanking } from '@/components/house-ranking';
import { OptionLabel } from '@/components/option-label';
import { HeroTitle, ResultsLights, Reveal } from '@/components/site-motion';
import { formatCeremonyDate } from '@/lib/schedule';
import { DuelResult } from '@/components/duel-card';
import { guestActions } from '@/lib/guest-slaps';
import { queridometroOptions } from '@/lib/types';
import type { AwardsResults, CinemaSocial, Duel, QueridometroTotal, ThemeResult } from '@/lib/types';

type ResultsViewProps = {
  dashboard: Omit<AwardsResults, 'ceremonyDate'> & { ceremonyDate?: string };
  simulated?: boolean;
  duels?: Duel[];
  queridometro?: QueridometroTotal[];
  social?: CinemaSocial | null;
};

const podiumPositions = [1, 2, 3] as const;
const visibleOptions = 5;

function ThemePodium({ results }: { results: ThemeResult[] }) {
  return (
    <ol className="house-podium theme-podium" role="list" aria-label="Pódio dos temas mais relevantes">
      {podiumPositions.map((position) => {
        const themes = results.filter((theme) => theme.relevancePosition === position);

        return (
          <Reveal as="li" key={position} className={'podium-place podium-place-' + position} order={3 - position} effect="podium">
            {themes.length ? (
              <div className="podium-person theme-podium-names">
                {themes.map((theme) => (
                  <div key={theme.id}>
                    <a href={'#tema-' + theme.id}><strong>{theme.title}</strong></a>
                    <span className="muted">Saldo {theme.relevanceScore}</span>
                  </div>
                ))}
              </div>
            ) : <p className="podium-empty">Sem colocado</p>}
            <p className="podium-step">{position}º <span>lugar</span></p>
          </Reveal>
        );
      })}
    </ol>
  );
}

function ThemeVoteList({ options, label, start }: {
  options: ThemeResult['winners'];
  label: string;
  start?: number;
}) {
  return (
    <ol className="winners" aria-label={label} start={start}>
      {options.map((option) => (
        <li key={option.id}>
          {option.nomineeId !== null
            ? <GuestAvatar name={option.label} photoId={option.photoId} compact />
            : <Trophy size={17} aria-hidden="true" />}
          <strong><OptionLabel option={option} /></strong>
          <span>{option.votes} {option.votes === 1 ? 'voto' : 'votos'}</span>
        </li>
      ))}
    </ol>
  );
}

function ThemeResults({ theme, order }: { theme: ThemeResult; order: number }) {
  const options = theme.optionResults ?? theme.winners;
  const remaining = options.slice(visibleOptions);

  return (
    <Reveal className="theme-card result-card" order={order}>
      <h3 id={'tema-' + theme.id}>{theme.title}</h3>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      {options.length ? (
        <ThemeVoteList options={options.slice(0, visibleOptions)} label={'Mais votados em ' + theme.title} />
      ) : <p className="muted">Nenhum voto neste tema.</p>}
      {remaining.length > 0 && (
        <details className="theme-vote-disclosure">
          <summary>
            <span className="theme-vote-more">Ver {remaining.length} {remaining.length === 1 ? 'opção a mais' : 'opções a mais'}</span>
            <span className="theme-vote-less">Mostrar menos</span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <ThemeVoteList options={remaining} start={visibleOptions + 1} label={'Demais opções em ' + theme.title} />
        </details>
      )}
      <p className="result-count">{theme.totalVotes} {theme.totalVotes === 1 ? 'voto' : 'votos'} na categoria · Saldo de relevância {theme.relevanceScore}</p>
    </Reveal>
  );
}

function actionTotal(guest: CinemaSocial['guests'][number]) {
  return guestActions.reduce((sum, { id }) => sum + (guest.actionCounts[id] ?? 0), 0);
}

export function ResultsView({ dashboard, simulated = false, duels = [], queridometro = [], social = null }: ResultsViewProps) {
  const targets = (social?.guests ?? [])
    .filter((guest) => actionTotal(guest) > 0 || guest.likeCount > 0)
    .sort((a, b) => actionTotal(b) - actionTotal(a) || b.likeCount - a.likeCount || a.name.localeCompare(b.name, 'pt-BR'));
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
          <>
            {dashboard.results.some((theme) => theme.relevancePosition !== null) && <ThemePodium results={dashboard.results} />}
            <div className="theme-grid theme-results-grid">
              {dashboard.results.map((theme, index) => (
                <ThemeResults key={theme.id} theme={theme} order={index % 4} />
              ))}
            </div>
          </>
        ) : <p className="empty-state muted">Nenhum tema publicado.</p>}
      </section>

      {queridometro.some((guest) => Object.values(guest.counts).some(Boolean)) && (
        <section className="dashboard-section" aria-labelledby="queridometro-title">
          <div className="section-heading">
            <div>
              <h2 id="queridometro-title">Queridômetro</h2>
              <p className="muted">Soma de todos os dias, ordenada por corações. Os votos são anônimos.</p>
            </div>
          </div>
          <ol className="queridometro-board" role="list">
            {queridometro.map((guest, index) => (
              <Reveal as="li" key={guest.id} className="theme-card queridometro-card" order={index % 4}>
                <div className="queridometro-person">
                  <span className="rank-position">{index + 1}º</span>
                  <GuestAvatar name={guest.name} photoId={guest.photoId} compact />
                  <strong>{guest.name}</strong>
                </div>
                <ul className="queridometro-counts" aria-label={'Emojis recebidos por ' + guest.name}>
                  {queridometroOptions.filter(({ id }) => guest.counts[id]).map(({ id, emoji, label }) => (
                    <li key={id}><span aria-hidden="true">{emoji}</span><span className="sr-only">{label}</span> {guest.counts[id]}</li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </ol>
        </section>
      )}

      {targets.length > 0 && (
        <section className="dashboard-section" aria-labelledby="actions-title">
          <div className="section-heading">
            <div>
              <h2 id="actions-title">Ações da casa</h2>
              <p className="muted">Tapas, dedos do meio, beijos, chutes, abraços e curtidas na foto que cada convidado recebeu. Tudo anônimo.</p>
            </div>
          </div>
          <ol className="queridometro-board" role="list">
            {targets.map((guest, index) => (
              <Reveal as="li" key={guest.id} className="theme-card queridometro-card" order={index % 4}>
                <div className="queridometro-person">
                  <span className="rank-position">{index + 1}º</span>
                  <GuestAvatar name={guest.name} photoId={guest.photoId} compact />
                  <strong>{guest.name}</strong>
                </div>
                <ul className="queridometro-counts" aria-label={'Ações recebidas por ' + guest.name}>
                  {guestActions.filter(({ id }) => guest.actionCounts[id]).map(({ id, emoji, many }) => (
                    <li key={id}><span aria-hidden="true">{emoji}</span><span className="sr-only">{many}</span> {guest.actionCounts[id]}</li>
                  ))}
                  {guest.likeCount > 0 && <li><span aria-hidden="true">📸</span><span className="sr-only">curtidas na foto</span> {guest.likeCount}</li>}
                </ul>
              </Reveal>
            ))}
          </ol>
        </section>
      )}

      {duels.length > 0 && (
        <section className="dashboard-section" aria-labelledby="duels-title">
          <div className="section-heading">
            <div>
              <h2 id="duels-title">Duelos</h2>
              <p className="muted">Disputas da casa, com o placar de cada lado.</p>
            </div>
          </div>
          <div className="theme-grid duel-grid">
            {duels.map((duel, index) => (
              <Reveal key={duel.id} className="theme-card duel-card" order={index % 4}>
                <DuelResult duel={duel} />
              </Reveal>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
