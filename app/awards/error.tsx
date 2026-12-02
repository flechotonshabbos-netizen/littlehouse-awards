'use client';

import Link from 'next/link';

export default function AwardsError({ reset }: { reset: () => void }) {
  return (
    <div className="site-page">
      <main className="dashboard error-page">
        <h1>O palco está indisponível.</h1>
        <p className="muted">Ocorreu um problema ao carregar a premiação.</p>
        <div>
          <button className="button button-gold" type="button" onClick={reset}>Tentar novamente</button>
          <Link className="button button-quiet" href="/">Voltar para a entrada</Link>
        </div>
      </main>
    </div>
  );
}
