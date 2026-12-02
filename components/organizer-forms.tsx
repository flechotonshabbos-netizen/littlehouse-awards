'use client';

import { useEffect, useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteOrganizerTheme, saveOrganizerSchedule, unlockOrganizer } from '@/app/awards/admin/actions';
import type { ActionState, OrganizerTheme } from '@/lib/types';

const initial: ActionState = {};

export function OrganizerUnlockForm() {
  const [state, action, pending] = useActionState(unlockOrganizer, initial);

  return (
    <form action={action} className="admin-form">
      <div className="composer-field">
        <label htmlFor="admin-key">Senha de administrador</label>
        <input id="admin-key" name="adminKey" type="password" autoComplete="current-password" maxLength={64} required />
      </div>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
      <button className="button button-gold" type="submit" disabled={pending}>
        {pending ? 'Verificando…' : 'Desbloquear painel'}
      </button>
    </form>
  );
}

type ScheduleFormProps = {
  ceremonyDate: string;
  closeAt: string;
  revealAt: string;
  closeFixed: boolean;
  revealFixed: boolean;
  refreshAfterMs: number;
};

export function OrganizerScheduleForm(props: ScheduleFormProps) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveOrganizerSchedule, initial);
  const [ceremony, setCeremony] = useState(props.ceremonyDate);
  const [close, setClose] = useState(props.closeAt);
  const [reveal, setReveal] = useState(props.revealAt);

  useEffect(() => {
    const timer = window.setTimeout(() => router.refresh(), Math.max(0, props.refreshAfterMs) + 100);
    return () => window.clearTimeout(timer);
  }, [router, props.refreshAfterMs]);

  return (
    <form action={action} className="admin-form">
      <div className="composer-field">
        <label htmlFor="admin-ceremony">Data da cerimônia</label>
        <input id="admin-ceremony" name="ceremonyDate" type="date" required value={ceremony} onChange={(event) => setCeremony(event.target.value)} />
      </div>
      <div className="composer-field">
        <label htmlFor="admin-close">Encerramento da votação</label>
        <input id="admin-close" name="closeAt" type="datetime-local" required disabled={props.closeFixed}
          value={props.closeFixed ? props.closeAt : close} onChange={(event) => setClose(event.target.value)} />
        {props.closeFixed && <p className="muted field-note">A votação já encerrou.</p>}
      </div>
      <div className="composer-field">
        <label htmlFor="admin-reveal">Revelação dos resultados</label>
        <input id="admin-reveal" name="revealAt" type="datetime-local" required disabled={props.revealFixed}
          value={props.revealFixed ? props.revealAt : reveal} onChange={(event) => setReveal(event.target.value)} />
        {props.revealFixed && <p className="muted field-note">Os resultados já foram revelados.</p>}
      </div>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
      {state.ok && <p className="admin-success" role="status">Datas salvas.</p>}
      <button className="button button-gold" type="submit" disabled={pending}>
        {pending ? 'Salvando…' : 'Salvar datas'}
      </button>
    </form>
  );
}

export function OrganizerThemeManager({ themes, canDelete }: { themes: OrganizerTheme[]; canDelete: boolean }) {
  return (
    <section className="admin-themes" aria-labelledby="admin-themes-title">
      <h2 id="admin-themes-title">Temas publicados</h2>
      <p className="muted">
        Excluir um tema também remove os votos dele e o voto de relevância, se houver.
      </p>
      {!canDelete && <p className="field-note muted">A exclusão fica disponível enquanto a votação estiver aberta.</p>}
      {themes.length ? (
        <ul className="admin-theme-list">
          {themes.map((theme) => <OrganizerThemeRow key={theme.id} theme={theme} canDelete={canDelete} />)}
        </ul>
      ) : <p className="muted admin-themes-empty">Nenhum tema publicado.</p>}
    </section>
  );
}

function OrganizerThemeRow({ theme, canDelete }: { theme: OrganizerTheme; canDelete: boolean }) {
  const [state, action, pending] = useActionState(deleteOrganizerTheme, initial);

  return (
    <li className="admin-theme-row">
      <div>
        <strong>{theme.title}</strong>
        <p className="muted">
          Criado por {theme.author} · {theme.voteCount} {theme.voteCount === 1 ? 'voto' : 'votos'}
          {' · '}{theme.highlightVotes} {theme.highlightVotes === 1 ? 'voto de relevância' : 'votos de relevância'}
        </p>
        {state.error && <p className="feedback" role="alert">{state.error}</p>}
      </div>
      <form action={action} onSubmit={(event) => {
        if (!window.confirm(`Excluir "${theme.title}" e todos os votos associados?`)) event.preventDefault();
      }}>
        <input type="hidden" name="themeId" value={theme.id} />
        <button className="button button-delete" type="submit" disabled={!canDelete || pending}>
          {pending ? 'Excluindo…' : 'Excluir'}
        </button>
      </form>
    </li>
  );
}
