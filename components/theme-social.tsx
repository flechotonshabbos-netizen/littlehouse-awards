'use client';

import { ChevronDown, MessageCircle, Send, SmilePlus, Trash2, X } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { addThemeComment, deleteThemeComment, toggleThemeReaction } from '@/app/awards/social-actions';
import { isSingleEmoji, reactionSuggestions } from '@/lib/types';
import type { ActionState, ThemeSocial } from '@/lib/types';

const initial: ActionState = {};
const empty: ThemeSocial = { comments: [], reactions: {}, myReactions: [] };

function ReactionButton({ themeId, emoji, count, active, open }: {
  themeId: string; emoji: string; count: number; active: boolean; open: boolean;
}) {
  const [state, action, pending] = useActionState(toggleThemeReaction, initial);

  return (
    <form action={action}>
      <input type="hidden" name="theme" value={themeId} />
      <input type="hidden" name="emoji" value={emoji} />
      <button type="submit" className="reaction" aria-pressed={active} aria-label={emoji + (count ? ', ' + count : '')}
        title={state.error ?? undefined} disabled={!open || pending}>
        <span aria-hidden="true">{emoji}</span>
        {count > 0 && <span className="reaction-count">{count}</span>}
      </button>
      {state.error && <span className="sr-only" role="alert">{state.error}</span>}
    </form>
  );
}

function CustomReaction({ themeId }: { themeId: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await toggleThemeReaction(previous, formData);
    if (result.ok) {
      setValue('');
      setEditing(false);
    }
    return result;
  }, initial);

  if (!editing) {
    return (
      <button type="button" className="reaction reaction-add" aria-label="Reagir com outro emoji" onClick={() => setEditing(true)}>
        <SmilePlus size={17} aria-hidden="true" />
      </button>
    );
  }

  return (
    <form action={action} className="reaction-custom">
      <input type="hidden" name="theme" value={themeId} />
      <label className="sr-only" htmlFor={'emoji-' + themeId}>Emoji</label>
      <input id={'emoji-' + themeId} name="emoji" value={value} onChange={(event) => setValue(event.target.value.trim())}
        placeholder="😀" autoFocus autoComplete="off" inputMode="text" maxLength={20} />
      <button className="button button-outline" type="submit" disabled={pending || !isSingleEmoji(value)}>Reagir</button>
      <button className="icon-button" type="button" aria-label="Cancelar" onClick={() => setEditing(false)}><X size={14} aria-hidden="true" /></button>
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
    </form>
  );
}

function CommentDelete({ id }: { id: string }) {
  const [, action, pending] = useActionState(deleteThemeComment, initial);
  return (
    <form action={action}>
      <input type="hidden" name="comment" value={id} />
      <button className="icon-button comment-delete" type="submit" aria-label="Excluir comentário" disabled={pending}>
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </form>
  );
}

export function ThemeSocialPanel({ themeId, social = empty, open }: {
  themeId: string; social?: ThemeSocial; open: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(addThemeComment, initial);
  const total = social.comments.length;
  // Sugestões fixas, mais qualquer emoji que alguém já tenha usado neste tema.
  const shownReactions = [...new Set([...reactionSuggestions, ...Object.keys(social.reactions), ...social.myReactions])];

  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);

  return (
    <div className="theme-social">
      <div className="reactions" role="group" aria-label="Reações ao tema">
        {shownReactions.map((emoji) => (
          <ReactionButton key={emoji} themeId={themeId} emoji={emoji}
            count={social.reactions[emoji] ?? 0} active={social.myReactions.includes(emoji)} open={open} />
        ))}
        {open && <CustomReaction themeId={themeId} />}
      </div>

      <details className="theme-comments">
        <summary>
          <MessageCircle size={16} aria-hidden="true" />
          <span>{total ? `${total} ${total === 1 ? 'comentário' : 'comentários'}` : 'Comentários'}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        {total > 0 ? (
          <ul className="comment-list">
            {social.comments.map((comment) => (
              <li key={comment.id}>
                <div>
                  <strong>{comment.mine ? 'Você' : 'Anônimo'}</strong>
                  <p>{comment.body}</p>
                </div>
                {comment.mine && open && <CommentDelete id={comment.id} />}
              </li>
            ))}
          </ul>
        ) : <p className="muted comment-empty">Nenhum comentário ainda.</p>}
        {open && (
          <form action={action} ref={form} className="comment-form">
            <input type="hidden" name="theme" value={themeId} />
            <label className="sr-only" htmlFor={'comment-' + themeId}>Novo comentário</label>
            <input id={'comment-' + themeId} name="body" maxLength={300} required placeholder="Escreva um comentário…" autoComplete="off" />
            <button className="button button-outline" type="submit" disabled={pending} aria-label="Enviar comentário">
              <Send size={15} aria-hidden="true" />
            </button>
            {state.error && <p className="feedback" role="alert">{state.error}</p>}
          </form>
        )}
      </details>
    </div>
  );
}
