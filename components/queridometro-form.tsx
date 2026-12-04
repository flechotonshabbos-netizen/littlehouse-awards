'use client';

import { Check } from 'lucide-react';
import { useActionState, useState } from 'react';
import { saveQueridometro } from '@/app/awards/queridometro/actions';
import { GuestAvatar } from '@/components/guest-avatar';
import { queridometroOptions } from '@/lib/types';
import type { ActionState, QueridometroEmoji, QueridometroGuest } from '@/lib/types';

const initial: ActionState = {};

export function QueridometroForm({ guests }: { guests: QueridometroGuest[] }) {
  const [state, action, pending] = useActionState(saveQueridometro, initial);
  const [choices, setChoices] = useState<Record<string, QueridometroEmoji | null>>(
    () => Object.fromEntries(guests.map((guest) => [guest.id, guest.mine])),
  );
  const missing = guests.filter((guest) => !choices[guest.id]).length;

  return (
    <form action={action} className="queridometro-form">
      <ul className="queridometro-rows">
        {guests.map((guest) => (
          <li key={guest.id}>
            <div className="queridometro-person">
              <GuestAvatar name={guest.name} photoId={guest.photoId} compact />
              <strong>{guest.name}</strong>
            </div>
            <input type="hidden" name={'emoji-' + guest.id} value={choices[guest.id] ?? ''} />
            <div className="queridometro-picker" role="radiogroup" aria-label={'Emoji para ' + guest.name}>
              {queridometroOptions.map(({ id, emoji, label }) => (
                <button key={id} type="button" role="radio" aria-checked={choices[guest.id] === id} aria-label={label} title={label}
                  onClick={() => setChoices({ ...choices, [guest.id]: id })}>
                  <span aria-hidden="true">{emoji}</span>
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
      {state.ok && <p className="receipt" role="status"><Check size={17} aria-hidden="true" /> Queridômetro enviado!</p>}
      <button className="button button-gold" type="submit" disabled={pending || missing === guests.length}>
        {pending ? 'Enviando…' : missing ? `Enviar (${missing} sem emoji)` : 'Enviar queridômetro'}
      </button>
    </form>
  );
}
