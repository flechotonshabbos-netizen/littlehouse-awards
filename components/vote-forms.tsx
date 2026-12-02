'use client';

import { useActionState, useState } from 'react';
import { castHighlightVote, castVote } from '@/app/actions';
import { OptionLabel } from '@/components/option-label';
import { GuestAvatar } from '@/components/guest-avatar';
import type { ActionState, Theme } from '@/lib/types';

const initial: ActionState = {};

export function ThemeVoteForm({ id, title, options }: Pick<Theme, 'id' | 'title' | 'options'>) {
  const [state, action, pending] = useActionState(castVote, initial);
  const [choice, setChoice] = useState('');

  return (
    <form action={action}>
      <input type="hidden" name="theme" value={id} />
      <fieldset className="vote-options theme-vote-options" disabled={pending || state.ok}>
        <legend className="sr-only">Vote em {title}</legend>
        {options.map((option) => (
          <label className="vote-option" key={option.id}>
            <input
              type="radio"
              name="option"
              value={option.id}
              checked={choice === option.id}
              onChange={() => setChoice(option.id)}
              required
            />
            {option.nomineeId !== null && <GuestAvatar name={option.label} photoId={option.photoId} compact />}
            <span><OptionLabel option={option} /></span>
          </label>
        ))}
      </fieldset>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
      <button className="button button-outline" type="submit" disabled={pending || state.ok || !choice}>
        {pending ? 'Registrando…' : 'Confirmar voto'}
      </button>
    </form>
  );
}

export function HighlightVoteForm({ themes }: { themes: Pick<Theme, 'id' | 'title' | 'author'>[] }) {
  const [state, action, pending] = useActionState(castHighlightVote, initial);
  const [choice, setChoice] = useState('');

  return (
    <form action={action} className="highlight-form">
      <label className="sr-only" htmlFor="highlight-choice">Tema de destaque</label>
      <select id="highlight-choice" name="theme" value={choice} onChange={(event) => setChoice(event.target.value)} required disabled={pending || state.ok}>
        <option value="" disabled>Selecione um tema</option>
        {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.title} · {theme.author}</option>)}
      </select>
      <button className="button button-outline" type="submit" disabled={pending || state.ok || !choice}>
        {pending ? 'Registrando…' : 'Confirmar destaque'}
      </button>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
    </form>
  );
}
