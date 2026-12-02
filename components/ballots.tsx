import { ThemeChoice, ThemeRelevance } from '@/components/vote-forms';
import { GuestAvatar } from '@/components/guest-avatar';
import { Reveal } from '@/components/site-motion';
import type { Theme } from '@/lib/types';

export function ThemeVote({ theme, open, order }: { theme: Theme; open: boolean; order: number }) {
  const voted = theme.options.find((option) => option.id === theme.selectedOptionId);
  const showNominees = !open || Boolean(voted);
  const nominees = showNominees ? theme.options.filter((option) => option.nomineeId !== null) : [];

  return (
    <Reveal className="theme-card ballot-card" order={order}>
      <div className="theme-card-heading">
        <h3>{theme.title}</h3>
        <ThemeRelevance id={theme.id} title={theme.title} score={theme.relevanceScore} vote={theme.myRelevanceVote} open={open} />
      </div>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      <ThemeChoice key={voted?.id ?? 'unvoted'} id={theme.id} title={theme.title} options={theme.options} voted={voted} open={open} />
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
    </Reveal>
  );
}
