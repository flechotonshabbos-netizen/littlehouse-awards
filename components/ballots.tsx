'use client';

import { Check, Star } from 'lucide-react';
import { useActionState, useState } from 'react';
import { castHighlightVote, castVote } from '@/app/actions';
import type { ActionState, Theme } from '@/lib/types';

const initial: ActionState = {};

export function ThemeVote({ theme, open }: { theme: Theme; open: boolean }) {
  const [state, action, pending] = useActionState(castVote, initial);
  const [choice, setChoice] = useState('');
  const voted = theme.options.find((option) => option.id === theme.selectedOptionId);
  const confirmed = voted ?? (state.ok ? theme.options.find((option) => option.id === choice) : null);

  return (
    <article className="theme-card">
      <h3>{theme.title}</h3>
      {theme.description && <p className="theme-description">{theme.description}</p>}
      <p className="byline">Criado por {theme.author}</p>
      {confirmed ? (
        <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu voto foi em <strong>{confirmed.label}</strong></p>
      ) : open ? (
        <form action={action}>
          <input type="hidden" name="theme" value={theme.id} />
          <fieldset className="vote-options" disabled={pending}>
            <legend className="sr-only">Vote em {theme.title}</legend>
            {theme.options.map((option) => (
              <label className="vote-option" key={option.id}>
                <input
                  type="radio"
                  name="option"
                  value={option.id}
                  checked={choice === option.id}
                  onChange={() => setChoice(option.id)}
                  required
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button className="button button-outline" type="submit" disabled={pending || !choice}>
            {pending ? 'Registrando…' : 'Confirmar voto'}
          </button>
        </form>
      ) : (
        <p className="muted">Você não votou neste tema.</p>
      )}
    </article>
  );
}

export function HighlightVote({ themes, selected, open }: { themes: Theme[]; selected: string | null; open: boolean }) {
  const [state, action, pending] = useActionState(castHighlightVote, initial);
  const [choice, setChoice] = useState('');
  const confirmed = themes.find((theme) => theme.id === (selected ?? (state.ok ? choice : null)));

  return (
    <section className="highlight-card" aria-labelledby="highlight-title">
      <div className="section-icon"><Star size={23} strokeWidth={1.45} aria-hidden="true" /></div>
      <div>
        <h2 id="highlight-title">Tema Mais Relevante</h2>
        <p className="muted">Escolha o tema que merece destaque na premiação. Você pode votar uma vez.</p>
        {confirmed ? (
          <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu destaque é <strong>{confirmed.title}</strong></p>
        ) : !open ? (
          <p className="muted">Você não escolheu um tema de destaque.</p>
        ) : themes.length === 0 ? (
          <p className="muted">A escolha fica disponível assim que um tema for publicado.</p>
        ) : (
          <form action={action} className="highlight-form">
            <label className="sr-only" htmlFor="highlight-choice">Tema de destaque</label>
            <select id="highlight-choice" name="theme" value={choice} onChange={(event) => setChoice(event.target.value)} required disabled={pending}>
              <option value="" disabled>Selecione um tema</option>
              {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.title} · {theme.author}</option>)}
            </select>
            <button className="button button-outline" type="submit" disabled={pending || !choice}>
              {pending ? 'Registrando…' : 'Confirmar destaque'}
            </button>
            {state.error && <p className="feedback" role="alert">{state.error}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
