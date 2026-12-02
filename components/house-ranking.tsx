import { GuestAvatar } from '@/components/guest-avatar';
import { Reveal } from '@/components/site-motion';
import type { AwardsResults } from '@/lib/types';

const podiumPositions = [1, 2, 3] as const;

function Wins({ count }: { count: number }) {
  return <span>{count} {count === 1 ? 'tema vencido' : 'temas vencidos'}</span>;
}

export function HouseRanking({ ranking }: Pick<AwardsResults, 'ranking'>) {
  if (!ranking.length) return <p className="empty-state muted">Nenhum convidado no ranking.</p>;

  const podium = ranking.filter((person) => person.wins > 0).slice(0, podiumPositions.length);
  const otherPlaces = ranking.slice(podium.length);

  return (
    <>
      <ol className="house-podium" role="list" aria-label="Pódio da casa">
        {podiumPositions.map((position) => {
          const person = podium[position - 1];

          return (
            <Reveal as="li" key={position} className={'podium-place podium-place-' + position} order={3 - position} effect="podium">
              {person ? (
                <div className="podium-person">
                  <GuestAvatar name={person.name} photoId={person.photoId} />
                  <strong>{person.name}</strong>
                  <Wins count={person.wins} />
                </div>
              ) : <p className="podium-empty">Sem colocado</p>}
              <p className="podium-step">{position}º <span>lugar</span></p>
            </Reveal>
          );
        })}
      </ol>
      {otherPlaces.length > 0 && (
        <ol className="ranking ranking-other-places" role="list" aria-label="Demais posições" start={podium.length + 1}>
          {otherPlaces.map((person, index) => {
            const position = podium.length + index + 1;
            return (
              <li key={person.id}>
                <span className="rank-position" aria-label={person.wins ? position + 'º lugar' : undefined}>
                  {person.wins ? position + 'º' : <span aria-hidden="true">—</span>}
                </span>
                <GuestAvatar name={person.name} photoId={person.photoId} compact />
                <strong>{person.name}</strong>
                <Wins count={person.wins} />
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
