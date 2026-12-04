import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GuestAvatar } from '@/components/guest-avatar';
import { QueridometroForm } from '@/components/queridometro-form';
import { Reveal } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { awardsPath } from '@/lib/awards-paths';
import { callAwards, getSessionHash } from '@/lib/backend';
import { queridometroOptions } from '@/lib/types';

export const dynamic = 'force-dynamic';

const queridometroPath = '/awards/queridometro';
const dayFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });
const formatDay = (day: string) => dayFormatter.format(new Date(day + 'T12:00:00Z'));

export default async function QueridometroPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const session = await getSessionHash();
  if (!session) redirect('/');

  const { dia } = await searchParams;
  const requested = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : null;
  const [data, schedule] = await Promise.all([
    callAwards('awards_queridometro', { p_session_hash: session, p_day: requested }),
    callAwards('awards_public_schedule', {}),
  ]);
  if (!data) redirect('/');

  const isToday = data.day === data.today;
  const others = data.guests.filter((guest) => guest.id !== data.viewer.id);

  return (
    <div className="site-page">
      <SiteHeader viewer={data.viewer.name} isOrganizer={data.viewer.isOrganizer} />
      <main className="dashboard">
        <header className="guest-directory-header entrance">
          <Link href={awardsPath} className="button button-quiet">Voltar para a premiação</Link>
          <p className="eyebrow"><Heart size={17} aria-hidden="true" /> Little House Awards</p>
          <h1>Queridômetro</h1>
          <p className="muted">Todo dia, dê um emoji para cada amigo. Os emojis recebidos e quem deu cada um aparecem para todos.</p>
        </header>

        {isToday && (
          <section className="dashboard-section" aria-labelledby="queridometro-vote">
            <div className="section-heading">
              <div>
                <h2 id="queridometro-vote">Seus emojis de hoje</h2>
                <p className="muted">Você pode mudar até o fim do dia.</p>
              </div>
            </div>
            <QueridometroForm key={others.map((guest) => guest.mine ?? '-').join('')} guests={others} />
          </section>
        )}

        <section className="dashboard-section" aria-labelledby="queridometro-board">
          <div className="section-heading">
            <div>
              <h2 id="queridometro-board">Queridômetro de {isToday ? 'hoje' : formatDay(data.day)}</h2>
              <p className="muted">Ordenado por corações recebidos.</p>
            </div>
            <nav className="queridometro-days" aria-label="Dias anteriores">
              {data.previousDay
                ? <Link className="button button-outline" prefetch={false} href={`${queridometroPath}?dia=${data.previousDay}`}><ChevronLeft size={16} aria-hidden="true" /> {formatDay(data.previousDay)}</Link>
                : null}
              {data.nextDay
                ? <Link className="button button-outline" prefetch={false} href={data.nextDay === data.today ? queridometroPath : `${queridometroPath}?dia=${data.nextDay}`}>{formatDay(data.nextDay)} <ChevronRight size={16} aria-hidden="true" /></Link>
                : !isToday && <Link className="button button-outline" prefetch={false} href={queridometroPath}>Hoje <ChevronRight size={16} aria-hidden="true" /></Link>}
            </nav>
          </div>
          <ol className="queridometro-board" role="list">
            {data.guests.map((guest, index) => {
              const received = queridometroOptions.filter(({ id }) => guest.counts[id]);
              return (
                <Reveal as="li" key={guest.id} className="theme-card queridometro-card" order={index % 4}>
                  <div className="queridometro-person">
                    <GuestAvatar name={guest.name} photoId={guest.photoId} compact />
                    <strong>{guest.name}</strong>
                  </div>
                  {received.length ? (
                    <ul className="queridometro-counts" aria-label={'Emojis recebidos por ' + guest.name}>
                      {received.map(({ id, emoji, label }) => (
                        <li key={id}><span aria-hidden="true">{emoji}</span><span className="sr-only">{label}</span> {guest.counts[id]}</li>
                      ))}
                    </ul>
                  ) : <p className="muted">Nenhum emoji ainda.</p>}
                  {received.length > 0 && (
                    <details className="queridometro-givers">
                      <summary>Quem deu</summary>
                      <ul>
                        {received.map(({ id, emoji, label }) => (
                          <li key={id}><span aria-hidden="true">{emoji}</span> <strong>{label}:</strong> {(guest.givers[id] ?? []).join(', ')}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </Reveal>
              );
            })}
          </ol>
        </section>
      </main>
      <SiteFooter revealAt={schedule.revealAt} />
    </div>
  );
}
