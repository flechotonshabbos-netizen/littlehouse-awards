'use client';

import { Eye, EyeOff, LockKeyhole, Ticket } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useActionState, useState } from 'react';
import { signIn } from '@/app/actions';
import type { ActionState } from '@/lib/types';

const initial: ActionState = {};

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, initial);
  const [show, setShow] = useState(false);
  const [code, setCode] = useState('');

  return (
    <MotionConfig reducedMotion="user">
      <form action={action} className="sign-in-form">
        <label htmlFor="invite-code">Senha do convite</label>
        <div className="code-field">
          <LockKeyhole size={17} strokeWidth={1.55} aria-hidden="true" />
          <input
            id="invite-code"
            name="code"
            type={show ? 'text' : 'password'}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="•••••"
            autoComplete="current-password"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={5}
            required
            aria-invalid={Boolean(state.error)}
            aria-describedby={state.error ? 'sign-in-feedback' : undefined}
          />
          <button
            className="code-toggle"
            type="button"
            aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {state.error && (
            <motion.p
              id="sign-in-feedback"
              className="feedback"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              {state.error}
            </motion.p>
          )}
        </AnimatePresence>

        <button className="button button-gold sign-in-submit" type="submit" disabled={pending}>
          <Ticket size={19} strokeWidth={1.6} aria-hidden="true" />
          {pending ? 'Entrando…' : 'Entrar na premiação'}
        </button>
      </form>
    </MotionConfig>
  );
}
