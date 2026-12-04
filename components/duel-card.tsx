'use client';

import { Check, Radio, Swords, Trash2 } from 'lucide-react';
import { useActionState } from 'react';
import { deleteDuel, voteDuel } from '@/app/awards/duelos/actions';
import { GuestAvatar } from '@/components/guest-avatar';
import { duelShare, formatDuelEnd } from '@/lib/duels';
import type { ActionState, Duel, DuelSide } from '@/lib/types';

const initial: ActionState = {};

function Side({ duel, side, data, share, leading }: {
  duel: Duel; side: 'a' | 'b'; data: DuelSide; share: number; leading: boolean;
}) {
  const [state, action, pending] = useActionState(voteDuel, initial);
  const chosen = duel.myVote === side;

  return (
    <form action={action} className={'duel-side' + (leading ? ' duel-side-leading' : '') + (chosen ? ' duel-side-chosen' : '')}>
      <input type="hidden" name="duel" value={duel.id} />
      <input type="hidden" name="side" value={side} />
      <GuestAvatar name={data.label} photoId={data.photoId} />
      <strong>{data.label}</strong>
      <p className="duel-share" aria-label={`${data.votes} votos, ${share}%`}>
        <span>{share}%</span>
        <small>{data.votes} {data.votes === 1 ? 'voto' : 'votos'}</small>
      </p>
      {!duel.closed && (
        <button className={'button ' + (chosen ? 'button-gold' : 'button-outline')} type="submit" disabled={pending || chosen}>
          {chosen ? <><Check size={16} aria-hidden="true" /> Seu voto</> : 'Votar'}
        </button>
      )}
      {state.error && <p className="feedback" role="alert">{state.error}</p>}
    </form>
  );
}

function DuelDelete({ id }: { id: string }) {
  const [, action, pending] = useActionState(deleteDuel, initial);
  return (
    <form action={action}>
      <input type="hidden" name="duel" value={id} />
      <button className="button button-quiet" type="submit" disabled={pending}>
        <Trash2 size={15} aria-hidden="true" /> Excluir duelo
      </button>
    </form>
  );
}

export function DuelCard({ duel }: { duel: Duel }) {
  const total = duel.a.votes + duel.b.votes;
  const shareA = duelShare(duel.a.votes, total);
  const shareB = total ? 100 - shareA : 0;
  const tie = duel.a.votes === duel.b.votes;

  return (
    <article className={'theme-card duel-card' + (duel.closed ? ' duel-closed' : '')}>
      <div className="duel-meta">
        <p className="eyebrow">
          {duel.closed ? <Swords size={15} aria-hidden="true" /> : <Radio size={15} aria-hidden="true" />}
          {duel.closed ? 'Encerrado' : 'Ao vivo'}{duel.auto ? ' · Duelo do dia' : ''}
        </p>
        <span className="muted">{formatDuelEnd(duel)}</span>
      </div>
      <h3>{duel.title}</h3>
      <div className="duel-arena">
        <Side duel={duel} side="a" data={duel.a} share={shareA} leading={!tie && duel.a.votes > duel.b.votes} />
        <span className="duel-versus" aria-hidden="true">VS</span>
        <Side duel={duel} side="b" data={duel.b} share={shareB} leading={!tie && duel.b.votes > duel.a.votes} />
      </div>
      <div className="duel-bar" role="img" aria-label={`${duel.a.label} ${shareA}%, ${duel.b.label} ${shareB}%`}>
        <span style={{ width: shareA + '%' }} />
        <span style={{ width: shareB + '%' }} />
      </div>
      <p className="result-count">{total} {total === 1 ? 'voto' : 'votos'} no total{duel.closed && !tie && total > 0
        ? ' · Vencedor: ' + (duel.a.votes > duel.b.votes ? duel.a.label : duel.b.label) : ''}{duel.closed && tie && total > 0 ? ' · Empate' : ''}</p>
      {duel.mine && !duel.closed && total === 0 && <DuelDelete id={duel.id} />}
    </article>
  );
}

// Versão sem formulários, usada na página de resultados.
export function DuelResult({ duel }: { duel: Duel }) {
  const total = duel.a.votes + duel.b.votes;
  const shareA = duelShare(duel.a.votes, total);
  const shareB = total ? 100 - shareA : 0;
  const winner = duel.a.votes === duel.b.votes ? null : duel.a.votes > duel.b.votes ? duel.a : duel.b;

  return (
    <>
      <div className="duel-meta">
        <p className="eyebrow">
          {duel.closed ? <Swords size={15} aria-hidden="true" /> : <Radio size={15} aria-hidden="true" />}
          {duel.closed ? 'Encerrado' : 'Ao vivo'}
        </p>
        <span className="muted">{formatDuelEnd(duel)}</span>
      </div>
      <h3>{duel.title}</h3>
      <div className="duel-arena">
        {[duel.a, duel.b].map((side, index) => (
          <div key={index} className={'duel-side' + (winner === side ? ' duel-side-leading' : '')}>
            <GuestAvatar name={side.label} photoId={side.photoId} compact />
            <strong>{side.label}</strong>
            <p className="duel-share"><span>{index ? shareB : shareA}%</span><small>{side.votes} {side.votes === 1 ? 'voto' : 'votos'}</small></p>
          </div>
        ))}
      </div>
      <p className="result-count">
        {total === 0 ? 'Nenhum voto.' : winner ? (duel.closed ? 'Vencedor: ' : 'Na frente: ') + winner.label : 'Empate'}
      </p>
    </>
  );
}
