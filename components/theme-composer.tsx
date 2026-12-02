'use client';

import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useActionState, useId, useRef, useState } from 'react';
import { createTheme, deleteOwnTheme, updateOwnTheme } from '@/app/actions';
import type { ActionState, Nominee, Theme } from '@/lib/types';

const initial: ActionState = {};

export function ThemeComposer({ participants, theme }: { participants: Nominee[]; theme?: Theme }) {
  const formId = useId();
  const editing = Boolean(theme);
  const canEditOptions = !theme || theme.editOptions === true;
  const heading = editing ? 'Editar tema' : 'Novo tema';
  const dialog = useRef<HTMLDialogElement>(null);
  const nextOption = useRef(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [nominees, setNominees] = useState<string[] | null>(null);
  const [options, setOptions] = useState<{ key: number; value: string }[]>([]);
  const allNominees = participants.map(({ id }) => id);
  const selected = nominees ?? allNominees;
  const total = selected.length + options.length;

  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    if (theme) {
      const originalNominees = theme.options.flatMap(({ nomineeId }) => nomineeId ? [nomineeId] : []);
      const originalFree = theme.options.filter(({ nomineeId }) => nomineeId === null);
      const changed = selected.length !== originalNominees.length || selected.some((id) => !originalNominees.includes(id))
        || options.length !== originalFree.length
        || options.some(({ value }, index) => value.trim() !== originalFree[index]?.label);
      formData.set('editOptions', canEditOptions && changed ? '1' : '0');
    }
    const result = await (theme ? updateOwnTheme : createTheme)(previous, formData);
    if (result.ok) {
      setTitle('');
      setDescription('');
      setNominees(null);
      setOptions([]);
      dialog.current?.close();
    }
    return result;
  }, initial);

  function openComposer() {
    if (theme) {
      setTitle(theme.title);
      setDescription(theme.description ?? '');
      setNominees(theme.options.flatMap(({ nomineeId }) => nomineeId ? [nomineeId] : []));
      setOptions(theme.options.filter(({ nomineeId }) => nomineeId === null)
        .map(({ label }) => ({ key: nextOption.current++, value: label })));
    }
    dialog.current?.showModal();
  }

  function addOption() {
    const key = nextOption.current++;
    setOptions([...options, { key, value: '' }]);
  }

  function toggleNominee(id: string, checked: boolean) {
    setNominees((current) => {
      const selection = current ?? allNominees;
      return checked ? [...selection, id] : selection.filter((nominee) => nominee !== id);
    });
  }

  return (
    <>
      <button id={editing ? undefined : 'tutorial-new-theme'} className={'button ' + (editing ? 'button-outline' : 'button-gold')}
        type="button" onClick={openComposer}>
        {editing ? <Pencil size={16} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} {heading}
      </button>
      <span className="sr-only" role="status">{state.ok ? (editing ? 'Tema atualizado.' : 'Tema publicado.') : ''}</span>
      <dialog className="composer" ref={dialog} aria-labelledby={formId + '-title'}>
        <form action={action}>
          {theme && <input type="hidden" name="theme" value={theme.id} />}
          <div className="composer-heading">
            <h2 id={formId + '-title'}>{heading}</h2>
            <button className="icon-button" type="button" aria-label="Fechar" disabled={pending} onClick={() => dialog.current?.close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <div className="composer-field">
            <label htmlFor={formId + '-theme-title'}>Título do tema</label>
            <input
              id={formId + '-theme-title'}
              name="title"
              placeholder="Ex.: Melhor história da casa"
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="composer-field">
            <label htmlFor={formId + '-description'}>Descrição do tema (opcional)</label>
            <textarea
              id={formId + '-description'}
              name="description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          {canEditOptions ? <>
            <input type="hidden" name="nomineeCount" value={selected.length} />
            <fieldset className="composer-options composer-nominees" disabled={pending}>
              <legend>Convidados indicados</legend>
              <div className="nominee-tools">
                <p className="muted" role="status">{selected.length} de {participants.length} selecionados</p>
                <div className="nominee-actions">
                  <button className="button button-quiet" type="button" disabled={!selected.length}
                    onClick={() => setNominees([])}>Limpar seleção</button>
                  <button className="button button-quiet" type="button" disabled={selected.length === participants.length}
                    onClick={() => setNominees(null)}>Selecionar todos</button>
                </div>
              </div>
              <div className="nominee-grid">
                {participants.map(({ id, name }) => (
                  <label className="vote-option" key={id}>
                    <input type="checkbox" name="nominee" value={id} checked={selected.includes(id)}
                      onChange={(event) => toggleNominee(id, event.target.checked)} />
                    <span>{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="composer-options">
              <legend>Opções de texto livre</legend>
              <p className="muted">
                {selected.length < 2 ? 'Complete o tema com pelo menos duas opções de voto no total.' : 'Adicione outras opções se fizer sentido para o tema.'}
              </p>
              {options.map((option, index) => (
                <div className="composer-option" key={option.key}>
                  <label className="sr-only" htmlFor={formId + '-option-' + option.key}>Opção {index + 1}</label>
                  <input
                    id={formId + '-option-' + option.key}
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
              {total < 20 && (
                <button type="button" className="button button-quiet" onClick={addOption}>
                  <Plus size={17} aria-hidden="true" /> Adicionar opção
                </button>
              )}
              {total > 20 && <p className="feedback">Desmarque indicados ou remova opções livres até ter no máximo 20 opções no total.</p>}
            </fieldset>
          </> : <p className="muted">O tema já recebeu votos. Você pode editar o título e a descrição.</p>}
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button className="button button-gold composer-submit" type="submit" disabled={pending || (canEditOptions && (total < 2 || total > 20))}>
            {editing ? (pending ? 'Salvando…' : 'Salvar alterações') : (pending ? 'Publicando…' : 'Publicar tema')}
          </button>
        </form>
      </dialog>
    </>
  );
}

export function DeleteOwnTheme({ theme }: { theme: Pick<Theme, 'id' | 'title'> }) {
  const [state, action, pending] = useActionState(deleteOwnTheme, initial);

  return (
    <form action={action} onSubmit={(event) => {
      if (!window.confirm('Excluir o tema “' + theme.title + '” e todos os votos dele?')) event.preventDefault();
    }}>
      <input type="hidden" name="theme" value={theme.id} />
      <button className="button button-delete" type="submit" disabled={pending}>
        <Trash2 size={16} aria-hidden="true" /> {pending ? 'Excluindo…' : 'Excluir tema'}
      </button>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
    </form>
  );
}
