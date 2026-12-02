'use client';

import { Plus, X } from 'lucide-react';
import { useActionState, useRef, useState } from 'react';
import { createTheme } from '@/app/actions';
import type { ActionState, Nominee } from '@/lib/types';

const initial: ActionState = {};
const initialNomineeCount = 2;

export function ThemeComposer({ participants }: { participants: Nominee[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nextOption = useRef(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [nomineeCount, setNomineeCount] = useState(initialNomineeCount);
  const [nominees, setNominees] = useState<string[]>([]);
  const [options, setOptions] = useState<{ key: number; value: string }[]>([]);
  const remaining = nomineeCount - nominees.length;
  const total = nominees.length + options.length;

  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await createTheme(previous, formData);
    if (result.ok) {
      setTitle('');
      setDescription('');
      setNomineeCount(initialNomineeCount);
      setNominees([]);
      setOptions([]);
      dialog.current?.close();
    }
    return result;
  }, initial);

  function addOption() {
    const key = nextOption.current++;
    setOptions([...options, { key, value: '' }]);
  }

  function toggleNominee(id: string, checked: boolean) {
    setNominees((current) => checked ? [...current, id] : current.filter((nominee) => nominee !== id));
  }

  return (
    <>
      <button id="tutorial-new-theme" className="button button-gold" type="button" onClick={() => dialog.current?.showModal()}>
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
          <div className="composer-field">
            <label htmlFor="theme-description">Descrição do tema (opcional)</label>
            <textarea
              id="theme-description"
              name="description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="composer-field">
            <label htmlFor="theme-nominee-count">Quantidade de indicados</label>
            <select
              id="theme-nominee-count"
              name="nomineeCount"
              value={nomineeCount}
              onChange={(event) => setNomineeCount(Number(event.target.value))}
            >
              <option value={0}>Nenhum convidado</option>
              {participants.map((_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
            </select>
          </div>
          {(nomineeCount > 0 || nominees.length > 0) && (
            <fieldset className="composer-options composer-nominees">
              <legend>Convidados indicados</legend>
              <p className="muted" role="status">
                {nominees.length} de {nomineeCount} selecionados
                {remaining > 0 && (remaining === 1 ? ' · Falta 1' : ' · Faltam ' + remaining)}
                {remaining < 0 && ' · Remova ' + Math.abs(remaining)}
              </p>
              <div className="nominee-grid">
                {participants.map(({ id, name }) => {
                  const checked = nominees.includes(id);
                  return (
                    <label className="vote-option" key={id}>
                      <input
                        type="checkbox"
                        name="nominee"
                        value={id}
                        checked={checked}
                        disabled={!checked && remaining <= 0}
                        onChange={(event) => toggleNominee(id, event.target.checked)}
                      />
                      <span>{name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          <fieldset className="composer-options">
            <legend>Opções de texto livre</legend>
            <p className="muted">
              {nomineeCount < 2 ? 'Complete o tema com pelo menos duas opções de voto no total.' : 'Adicione outras opções se fizer sentido para o tema.'}
            </p>
            {options.map((option, index) => (
              <div className="composer-option" key={option.key}>
                <label className="sr-only" htmlFor={'theme-option-' + option.key}>Opção {index + 1}</label>
                <input
                  id={'theme-option-' + option.key}
                  name="option"
                  placeholder={'Opção ' + (index + 1)}
                  required
                  maxLength={80}
                  value={option.value}
                  onChange={(event) => setOptions(options.map((current) =>
                    current.key === option.key ? { ...current, value: event.target.value } : current,
                  ))}
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label={'Remover opção ' + (index + 1)}
                  onClick={() => setOptions(options.filter((current) => current.key !== option.key))}
                >
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
            ))}
            {options.length + nomineeCount < 20 && (
              <button type="button" className="button button-quiet" onClick={addOption}>
                <Plus size={17} aria-hidden="true" /> Adicionar opção
              </button>
            )}
            {options.length + nomineeCount > 20 && <p className="feedback">Remova opções livres até ter no máximo 20 opções no total.</p>}
          </fieldset>
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button className="button button-gold composer-submit" type="submit" disabled={pending || remaining !== 0 || total < 2 || total > 20}>
            {pending ? 'Publicando…' : 'Publicar tema'}
          </button>
        </form>
      </dialog>
    </>
  );
}
