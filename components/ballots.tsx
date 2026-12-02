import { Check, Star } from 'lucide-react';
import { HighlightVoteForm, ThemeVoteForm } from '@/components/vote-forms';
import { OptionLabel } from '@/components/option-label';
import { GuestAvatar } from '@/components/guest-avatar';
import type { Theme } from '@/lib/types';

export function ThemeAuthor({ name, photoId }: { name: string; photoId: string | null }) {
  return (
    <div className="theme-author">
      <GuestAvatar name={name} photoId={photoId} compact />
      <p className="byline">Criado por {name}</p>
    </div>
  );
}

export function ThemeVote({ theme, open }: { theme: Theme; open: boolean }) {
  const voted = theme.options.find((option) => option.id === theme.selectedOptionId);
  const showNominees = !open || Boolean(voted);
  const nominees = showNominees ? theme.options.filter((option) => option.nomineeId !== null) : [];

  return (
    <article className="theme-card">
      <h3>{theme.title}</h3>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      <ThemeAuthor name={theme.author} photoId={theme.authorPhotoId} />
      {voted ? (
        <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu voto foi em <strong><OptionLabel option={voted} /></strong></p>
      ) : open ? (
        <ThemeVoteForm id={theme.id} title={theme.title} options={theme.options} />
      ) : (
        <p className="muted">Você não votou neste tema.</p>
      )}
      {nominees.length > 0 && (
        <ul className="theme-nominees" aria-label="Convidados indicados">
          {nominees.map((nominee) => (
            <li key={nominee.id}>
              <GuestAvatar name={nominee.label} photoId={nominee.photoId} compact />
              <span>{nominee.label}</span>
            </li>
          ))}
        </ul>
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
