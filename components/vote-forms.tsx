'use client';

import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { useActionState, useState } from 'react';
import { castVote, setRelevanceVote } from '@/app/actions';
import { OptionLabel } from '@/components/option-label';
import { GuestAvatar } from '@/components/guest-avatar';
import type { ActionState, Option, RelevanceVote, Theme } from '@/lib/types';

const initial: ActionState = {};

type ThemeChoiceProps = Pick<Theme, 'id' | 'title' | 'options'> & { voted: Option | undefined; open: boolean };

export function ThemeChoice({ id, title, options, voted, open }: ThemeChoiceProps) {
  const [state, action, pending] = useActionState(castVote, initial);
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState(voted?.id ?? '');

  if (!open && !voted) return <p className="muted">Você não votou neste tema.</p>;

  return (
    <>
      {voted && (
        <div className="theme-vote-receipt">
          <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Seu voto foi em <strong><OptionLabel option={voted} /></strong></p>
          {open && (
            <button type="button" className="button button-quiet" aria-expanded={editing} disabled={pending}
              aria-controls={'theme-vote-' + id} onClick={() => {
                setChoice(voted.id);
                setEditing(!editing);
              }}>
              {editing ? 'Cancelar troca' : 'Trocar voto'}
            </button>
          )}
        </div>
      )}
      {open && (
        <div hidden={Boolean(voted) && !editing} id={'theme-vote-' + id}>
          {(!voted || editing) && (
            <form action={action}>
              <input type="hidden" name="theme" value={id} />
              <fieldset className="vote-options theme-vote-options" disabled={pending}>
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
              <button className="button button-outline" type="submit" disabled={pending || !choice || choice === voted?.id}>
                {pending ? 'Registrando…' : 'Confirmar voto'}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

type ThemeRelevanceProps = Pick<Theme, 'id' | 'title'> & { score: number; vote: RelevanceVote; open: boolean };

export function ThemeRelevance({ id, title, score, vote, open }: ThemeRelevanceProps) {
  const [state, action, pending] = useActionState(setRelevanceVote, initial);

  return (
    <form action={action} className="theme-relevance">
      <input type="hidden" name="theme" value={id} />
      <fieldset className="relevance-controls" disabled={!open || pending}>
        <legend className="sr-only">Relevância de {title}</legend>
        <button type="submit" name="relevance" value={vote === 1 ? 0 : 1} aria-label="Mais relevante" aria-pressed={vote === 1}>
          <ArrowUp size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <span className="relevance-score" role="status">
          <span className="sr-only">Saldo de relevância </span>
          <span className="relevance-score-value" key={score}>{score}</span>
        </span>
        <button type="submit" name="relevance" value={vote === -1 ? 0 : -1} aria-label="Menos relevante" aria-pressed={vote === -1}>
          <ArrowDown size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </fieldset>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
    </form>
  );
}
