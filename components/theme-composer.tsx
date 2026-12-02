'use client';

import { Plus, X } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';
import { createTheme } from '@/app/actions';
import type { ActionState } from '@/lib/types';

const initial: ActionState = {};
const initialOptions = [{ key: 0, value: '' }, { key: 1, value: '' }];

export function ThemeComposer({ participants }: { participants: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nextOption = useRef(2);
  const [title, setTitle] = useState('');
  const [options, setOptions] = useState(initialOptions);

  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await createTheme(previous, formData);
    if (result.ok) {
      setTitle('');
      setOptions(initialOptions);
      dialog.current?.close();
    }
    return result;
  }, initial);

  function addOption() {
    const key = nextOption.current++;
    setOptions([...options, { key, value: '' }]);
  }

  return (
    <>
      <button className="button button-gold" type="button" onClick={() => dialog.current?.showModal()}>
        <Plus size={18} aria-hidden="true" /> Novo tema
      </button>
      <span className="sr-only" role="status">{state.ok ? 'Tema publicado.' : ''}</span>
      <dialog className="composer" ref={dialog} aria-labelledby="composer-title">
        <form action={action}>
          <div className="composer-heading">
            <h2 id="composer-title">Novo tema</h2>
            <button className="icon-button" type="button" aria-label="Fechar" onClick={() => dialog.current?.close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <div className="composer-field">
            <label htmlFor="theme-title">Título do tema</label>
            <input
              id="theme-title"
              name="title"
              placeholder="Ex.: Melhor história da casa"
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <fieldset className="composer-options">
            <legend>Opções de voto</legend>
            <p className="muted">Escolha um convidado da lista ou escreva uma opção livre.</p>
            <datalist id="award-participants">
              {participants.map((name) => <option key={name} value={name} />)}
            </datalist>
            {options.map((option, index) => (
              <div className="composer-option" key={option.key}>
                <label className="sr-only" htmlFor={'theme-option-' + option.key}>Opção {index + 1}</label>
                <input
                  id={'theme-option-' + option.key}
                  name="option"
                  list="award-participants"
                  placeholder={'Opção ' + (index + 1)}
                  required
                  maxLength={80}
                  value={option.value}
                  onChange={(event) => setOptions(options.map((current) =>
                    current.key === option.key ? { ...current, value: event.target.value } : current,
                  ))}
                />
                {options.length > 2 && (
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={'Remover opção ' + (index + 1)}
                    onClick={() => setOptions(options.filter((current) => current.key !== option.key))}
                  >
                    <X size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
            {options.length < 20 && (
              <button type="button" className="button button-quiet" onClick={addOption}>
                <Plus size={17} aria-hidden="true" /> Adicionar opção
              </button>
            )}
          </fieldset>
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button className="button button-gold composer-submit" type="submit" disabled={pending}>
            {pending ? 'Publicando…' : 'Publicar tema'}
          </button>
        </form>
      </dialog>
    </>
  );
}
