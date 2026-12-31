import { Play, Sparkle } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { GoldParticles } from '@/components/gold-particles';
import { SignInForm } from '@/components/sign-in-form';
import { HeroTitle } from '@/components/site-motion';
import { SiteFooter, SiteHeader } from '@/components/site-shell';
import { callAwards, getSessionHash } from '@/lib/backend';

export default async function LoginPage() {
  const sessionHash = await getSessionHash();
  if (sessionHash) {
    const dashboard = await callAwards('awards_dashboard', { p_session_hash: sessionHash }).catch(() => null);
    if (dashboard) redirect('/awards');
  }
  const schedule = await callAwards('awards_public_schedule', {}).catch(() => null);
  // Depois da revelação, a apresentação dos resultados fica aberta para quem não tem convite.
  const revealed = Boolean(schedule && Date.now() >= Date.parse(schedule.revealAt));

  return (
    <div className="site-page">
      <SiteHeader />
      <main className="entry-frame" aria-labelledby="entry-title">
        <div className="entry-art" aria-hidden="true" />
        <GoldParticles hero />
        <div className="corner corner-top" aria-hidden="true" />
        <div className="corner corner-bottom" aria-hidden="true" />
        <div className="entry-copy">
          <p className="eyebrow entry-eyebrow"><span aria-hidden="true" /> Edição 2026</p>
          <HeroTitle id="entry-title" lead="Little House" accent="Awards." />
          <div className="entry-divider" aria-hidden="true"><Sparkle size={14} strokeWidth={1.5} /></div>
          {revealed ? (
            <>
              <p className="entry-intro">Uma premiação entre amigos. Os resultados saíram: assista à apresentação ou entre com a senha do seu convite.</p>
              <Link href="/apresentacao" prefetch={false} className="button button-gold entry-watch">
                <Play size={17} aria-hidden="true" /> Assistir à apresentação
              </Link>
            </>
          ) : (
            <p className="entry-intro">Uma premiação entre amigos. Entre com a senha do seu convite para participar.</p>
          )}
          <SignInForm />
        </div>
      </main>
      <SiteFooter revealAt={schedule?.revealAt} />
    </div>
  );
}
