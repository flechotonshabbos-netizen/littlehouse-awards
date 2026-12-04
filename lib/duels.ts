import type { Duel } from '@/lib/types';

export const duelsPath = '/awards/duelos';
export const duelMaxDate = '2026-12-31';
export const duelRefreshMs = 5_000;

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', timeZone: 'UTC' });
const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza',
});

export function formatDuelEnd(duel: Pick<Duel, 'endsOn' | 'endsAt' | 'closed'>) {
  const verb = duel.closed ? 'Encerrado ' : 'Termina ';
  if (duel.endsOn) return verb + 'em ' + dateFormatter.format(new Date(duel.endsOn + 'T12:00:00Z'));
  return verb + 'na revelação, ' + timeFormatter.format(new Date(duel.endsAt));
}

export function duelShare(votes: number, total: number) {
  return total ? Math.round((votes / total) * 100) : 0;
}
