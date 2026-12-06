import { Sun } from 'lucide-react';
import { ThemeChoice, ThemeRelevance } from '@/components/vote-forms';
import { GuestAvatar } from '@/components/guest-avatar';
import { Reveal } from '@/components/site-motion';
import { DeleteOwnTheme, ThemeComposer } from '@/components/theme-composer';
import { ThemeSocialPanel } from '@/components/theme-social';
import type { Nominee, Theme, ThemeSocial } from '@/lib/types';

export function ThemeVote({ theme, open, order, participants, social, featured = false }: {
  theme: Theme; open: boolean; order: number; participants: Nominee[]; social?: ThemeSocial; featured?: boolean;
}) {
  const voted = theme.options.find((option) => option.id === theme.selectedOptionId);
  const showNominees = !open || Boolean(voted);
  const nominees = showNominees ? theme.options.filter((option) => option.nomineeId !== null) : [];

  return (
    <Reveal className={'theme-card ballot-card' + (featured ? ' theme-of-day' : '')} order={order} id={'card-' + theme.id}>
      {featured && <p className="theme-of-day-badge"><Sun size={14} aria-hidden="true" /> Tema do dia</p>}
      <div className="theme-card-heading">
        <h3>{theme.title}</h3>
        <ThemeRelevance id={theme.id} title={theme.title} score={theme.relevanceScore} vote={theme.myRelevanceVote} open={open} />
      </div>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      <ThemeChoice key={voted?.id ?? 'unvoted'} id={theme.id} title={theme.title} options={theme.options} voted={voted} open={open} />
      {open && social?.pending !== undefined && (
        <p className="theme-pending">
          {social.pending <= 0 ? 'Todos já votaram' : social.pending === 1 ? 'Falta 1 pessoa votar' : `Faltam ${social.pending} pessoas votarem`}
        </p>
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
      <ThemeSocialPanel themeId={theme.id} social={social} open={open} />
      {open && theme.editOptions !== undefined && (
        <div className="own-theme-actions">
          <ThemeComposer participants={participants} theme={theme} />
          <DeleteOwnTheme theme={theme} />
        </div>
      )}
    </Reveal>
  );
}
