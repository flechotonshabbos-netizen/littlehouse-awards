'use client';

import { Plus, X } from 'lucide-react';
import { useActionState, useId, useRef, useState } from 'react';
import { createDuel } from '@/app/awards/duelos/actions';
import { duelMaxDate } from '@/lib/duels';
import type { ActionState } from '@/lib/types';

const initial: ActionState = {};

export function DuelComposer({ guests, today }: { guests: string[]; today: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [when, setWhen] = useState<'reveal' | 'date'>('reveal');
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await createDuel(previous, formData);
    if (result.ok) dialog.current?.close();
    return result;
  }, initial);

  return (
    <>
      <button className="button button-gold" type="button" onClick={() => dialog.current?.showModal()}>
        <Plus size={18} aria-hidden="true" /> Novo duelo
      </button>
      <dialog className="composer" ref={dialog} aria-labelledby={id + '-title'}>
        <form action={action}>
          <div className="composer-heading">
            <h2 id={id + '-title'}>Novo duelo</h2>
            <button className="icon-button" type="button" aria-label="Fechar" disabled={pending} onClick={() => dialog.current?.close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <div className="composer-field">
            <label htmlFor={id + '-q'}>Pergunta</label>
            <input id={id + '-q'} name="title" required minLength={3} maxLength={100} placeholder="Ex.: Quem chega mais atrasado?" />
          </div>
          <datalist id={id + '-guests'}>{guests.map((name) => <option key={name} value={name} />)}</datalist>
          <div className="composer-field">
            <label htmlFor={id + '-a'}>Lado A</label>
            <input id={id + '-a'} name="a" required maxLength={40} list={id + '-guests'} placeholder="Convidado ou texto livre" />
          </div>
          <div className="composer-field">
            <label htmlFor={id + '-b'}>Lado B</label>
            <input id={id + '-b'} name="b" required maxLength={40} list={id + '-guests'} placeholder="Convidado ou texto livre" />
          </div>
          <fieldset className="composer-options duel-when">
            <legend>Quando o duelo termina?</legend>
            <label className="vote-option">
              <input type="radio" name="when" value="reveal" checked={when === 'reveal'} onChange={() => setWhen('reveal')} />
              <span>No dia do resultado</span>
            </label>
            <label className="vote-option">
              <input type="radio" name="when" value="date" checked={when === 'date'} onChange={() => setWhen('date')} />
              <span>Em uma data que eu escolher</span>
            </label>
            {when === 'date' && (
              <div className="composer-field">
                <label htmlFor={id + '-date'}>Data final (até 31/12/2026)</label>
                <input id={id + '-date'} name="date" type="date" required min={today} max={duelMaxDate} defaultValue={today} />
              </div>
            )}
          </fieldset>
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button className="button button-gold composer-submit" type="submit" disabled={pending}>
            {pending ? 'Criando…' : 'Criar duelo'}
          </button>
        </form>
      </dialog>
    </>
  );
}
