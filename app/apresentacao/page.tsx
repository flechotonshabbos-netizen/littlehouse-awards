import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ResultsCinema } from '@/components/cinema/results-cinema';
import { ResultsView } from '@/components/results-view';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards } from '@/lib/backend';
import { formatCeremonyDate } from '@/lib/schedule';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Apresentação pública: depois da revelação, qualquer pessoa com o link assiste sem login.
export default async function PublicCinemaPage() {
  const cinema = await callAwards('awards_public_cinema', {}).catch(() => null);
  if (!cinema) redirect('/');
  const { results, duels, queridometro, social } = cinema;

  return (
    <div className="site-page">
      <SiteHeader />
      <main className="dashboard">
        <ResultsCinema dashboard={results} duels={duels} queridometro={queridometro} social={social}
          ceremonyLabel={formatCeremonyDate(results.ceremonyDate)}>
          <ResultsView dashboard={results} duels={duels} queridometro={queridometro} social={social} />
        </ResultsCinema>
      </main>
      <SiteFooter revealAt={cinema.revealAt} />
    </div>
  );
}
