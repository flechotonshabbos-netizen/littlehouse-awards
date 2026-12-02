'use client';

import { useEffect, useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveOrganizerSchedule, unlockOrganizer } from '@/app/awards/admin/actions';
import type { ActionState } from '@/lib/types';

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
