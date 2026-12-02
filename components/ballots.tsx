import { Check, Star } from 'lucide-react';
import { HighlightVoteForm, ThemeVoteForm } from '@/components/vote-forms';
import { OptionLabel } from '@/components/option-label';
import type { Theme } from '@/lib/types';

export function ThemeVote({ theme, open }: { theme: Theme; open: boolean }) {
  const voted = theme.options.find((option) => option.id === theme.selectedOptionId);

  return (
    <article className="theme-card">
      <h3>{theme.title}</h3>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      <p className="byline">Criado por {theme.author}</p>
      {voted ? (
        <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu voto foi em <strong><OptionLabel option={voted} /></strong></p>
      ) : open ? (
        <ThemeVoteForm id={theme.id} title={theme.title} options={theme.options} />
      ) : (
        <p className="muted">Você não votou neste tema.</p>
      )}
    </article>
  );
}

export function HighlightVote({ themes, selected, open }: { themes: Theme[]; selected: string | null; open: boolean }) {
  const voted = themes.find((theme) => theme.id === selected);

  return (
    <section className="highlight-card" aria-labelledby="highlight-title">
      <div className="section-icon"><Star size={23} strokeWidth={1.45} aria-hidden="true" /></div>
      <div>
        <h2 id="highlight-title">Tema Mais Relevante</h2>
        <p className="muted">Escolha o tema que merece destaque na premiação. Você pode votar uma vez.</p>
        {voted ? (
          <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu destaque é <strong>{voted.title}</strong></p>
        ) : !open ? (
          <p className="muted">Você não escolheu um tema de destaque.</p>
        ) : themes.length === 0 ? (
          <p className="muted">A escolha fica disponível assim que um tema for publicado.</p>
        ) : (
          <HighlightVoteForm themes={themes.map(({ id, title, author }) => ({ id, title, author }))} />
        )}
      </div>
    </section>
  );
}
