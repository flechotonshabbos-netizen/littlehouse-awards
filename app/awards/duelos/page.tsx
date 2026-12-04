import { Swords } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { DuelCard } from '@/components/duel-card';
import { DuelComposer } from '@/components/duel-composer';
import { LiveRefresh } from '@/components/live-refresh';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { awardsPath } from '@/lib/awards-paths';
import { callAwards, getSessionHash } from '@/lib/backend';
import { duelRefreshMs } from '@/lib/duels';

export const dynamic = 'force-dynamic';

export default async function DuelsPage() {
  const session = await getSessionHash();
  if (!session) redirect('/');
  const data = await callAwards('awards_duels', { p_session_hash: session });
  if (!data) redirect('/');

  const open = data.duels.filter((duel) => !duel.closed);
  const closed = data.duels.filter((duel) => duel.closed);

  return (
    <div className="site-page">
      <SiteHeader viewer={data.viewer.name} isOrganizer={data.viewer.isOrganizer} />
      <main className="dashboard">
        <LiveRefresh interval={duelRefreshMs} active={open.length > 0} />
        <header className="guest-directory-header entrance">
          <Link href={awardsPath} className="button button-quiet">Voltar para a premiação</Link>
          <p className="eyebrow"><Swords size={17} aria-hidden="true" /> Little House Awards</p>
          <h1>Duelos</h1>
          <p className="muted">Escolha um lado e acompanhe a disputa ao vivo. Se ninguém criar um duelo no dia, a casa sorteia um.</p>
          <div><DuelComposer guests={data.guests} today={data.today} /></div>
        </header>

        <section className="dashboard-section" aria-labelledby="open-duels">
          <div className="section-heading"><h2 id="open-duels">Em andamento</h2></div>
          {open.length ? (
            <div className="theme-grid duel-grid">{open.map((duel) => <DuelCard key={duel.id} duel={duel} />)}</div>
          ) : <p className="empty-state muted">Nenhum duelo em andamento.</p>}
        </section>

        {closed.length > 0 && (
          <section className="dashboard-section" aria-labelledby="closed-duels">
            <div className="section-heading"><h2 id="closed-duels">Encerrados</h2></div>
            <div className="theme-grid duel-grid">{closed.map((duel) => <DuelCard key={duel.id} duel={duel} />)}</div>
          </section>
        )}
      </main>
      <SiteFooter revealAt={data.revealAt} />
    </div>
  );
}
