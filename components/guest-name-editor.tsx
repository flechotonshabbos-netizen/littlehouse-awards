'use client';

import { Pencil } from 'lucide-react';
import { useActionState, useState } from 'react';
import { saveGuestDisplayName } from '@/app/awards/convidados/actions';
import type { ActionState } from '@/lib/types';

const initial: ActionState = {};

export function GuestNameEditor({ currentName }: { currentName: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(currentName);
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData) => {
    const result = await saveGuestDisplayName(previous, data);
    if (result.ok) setOpen(false);
    return result;
  }, initial);

  return (
    <div className="guest-name-editor">
      <button type="button" className="button button-outline" aria-expanded={open}
        onClick={() => { if (!open) setDraft(currentName); setOpen(!open); }}>
        <Pencil size={16} aria-hidden="true" /> Editar nome
      </button>
      {open && (
        <form action={action} className="profile-name-form">
          <label htmlFor="guest-display-name">Nome de exibição</label>
          <input id="guest-display-name" name="name" autoComplete="nickname" required
            value={draft} onChange={(event) => setDraft(event.target.value)} disabled={pending} />
          {state.error && <p className="feedback" role="alert">{state.error}</p>}
          <button type="submit" className="button button-gold" disabled={pending}>
            {pending ? 'Salvando…' : 'Salvar nome'}
          </button>
        </form>
      )}
      {!open && state.ok && <p className="avatar-success" role="status">Nome salvo.</p>}
    </div>
  );
}
