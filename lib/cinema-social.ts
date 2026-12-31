// Dados derivados e linhas do tempo das cenas do Queridômetro e das Ações da casa.
import { guestActions } from '@/lib/guest-slaps';
import type { GuestAction } from '@/lib/guest-slaps';
import { queridometroOptions } from '@/lib/types';
import type { CinemaGuest, CinemaSocial, QueridometroEmoji, QueridometroTotal } from '@/lib/types';

type SocialInput = { queridometro: QueridometroTotal[]; social: CinemaSocial | null };
type Person = { id: string; name: string; photoId: string | null };

export const emojiColors: Record<QueridometroEmoji, string> = {
  heart: '#ff4d6d', plant: '#5fd068', snake: '#2bb673', bag: '#c8915a',
  vomit: '#9acd32', bomb: '#ff8c2b', cookie: '#d9a066', broken: '#b0365a',
};
export const actionColors: Record<GuestAction, string> = {
  slap: '#ffcf4d', finger: '#ff5a5a', kiss: '#ff6fae', kick: '#5ab0ff', hug: '#ffb37a',
};

export const emojiAwardCopy: Record<Exclude<QueridometroEmoji, 'heart'>, { title: string; line: string }> = {
  plant: { title: 'Mais plantas', line: 'Quem só fez figuração na casa' },
  snake: { title: 'Mais cobras', line: 'Cuidado com o bote' },
  bag: { title: 'Mais malas', line: 'A casa já separou as malas' },
  vomit: { title: 'Mais vômitos', line: 'Embrulhou o estômago da casa' },
  bomb: { title: 'Mais bombas', line: 'Pronto para explodir' },
  cookie: { title: 'Mais biscoitos', line: 'Quem mais biscoitou' },
  broken: { title: 'Mais corações partidos', line: 'Decepcionou a casa' },
};
export const actionAwardCopy: Record<GuestAction, { title: string; verb: string }> = {
  slap: { title: 'Mais tapas na cara', verb: 'levou' },
  kiss: { title: 'Mais beijada', verb: 'recebeu' },
  kick: { title: 'Mais chutada', verb: 'levou' },
  finger: { title: 'Mais dedos do meio', verb: 'recebeu' },
  hug: { title: 'Mais abraçada', verb: 'recebeu' },
};

const negativeIds = queridometroOptions.map(({ id }) => id).filter((id) => id !== 'heart');
const count = (counts: Partial<Record<string, number>> | undefined, id: string) => counts?.[id] ?? 0;
const person = (guest: Person): Person => ({ id: guest.id, name: guest.name, photoId: guest.photoId });

function topBy<T extends Person>(rows: T[], value: (row: T) => number, size = 3) {
  return rows.map((row) => ({ ...person(row), value: value(row) }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, size);
}

export type Ranked = Person & { value: number };

export function queridometroStats({ queridometro, social }: SocialInput) {
  const guests = queridometro;
  const totals = Object.fromEntries(queridometroOptions.map(({ id }) => [id, guests.reduce((sum, guest) => sum + count(guest.counts, id), 0)])) as Record<QueridometroEmoji, number>;
  const total = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const days = social?.days ?? [];
  const avgGivers = days.length ? days.reduce((sum, day) => sum + day.givers, 0) / days.length : 0;
  const hearts = topBy(guests, (guest) => count(guest.counts, 'heart'));
  const awards = negativeIds.map((id) => ({ id, top: topBy(guests, (guest) => count(guest.counts, id)) }))
    .filter((award) => award.top.length > 0) as { id: Exclude<QueridometroEmoji, 'heart'>; top: Ranked[] }[];

  const balances = guests.map((guest) => {
    const love = count(guest.counts, 'heart');
    const hate = negativeIds.reduce((sum, id) => sum + count(guest.counts, id), 0);
    return { ...person(guest), love, hate, net: love - hate };
  }).filter((row) => row.love + row.hate > 0);
  const byNet = [...balances].sort((a, b) => b.net - a.net || a.name.localeCompare(b.name, 'pt-BR'));
  const loved = byNet[0];
  const hated = byNet.length > 1 ? byNet[byNet.length - 1] : undefined;
  const balance = loved && hated && hated.id !== loved.id && hated.hate > 0 ? { loved, hated } : null;

  const board = guests.map((guest) => ({
    ...person(guest), counts: guest.counts,
    total: queridometroOptions.reduce((sum, { id }) => sum + count(guest.counts, id), 0),
  })).filter((row) => row.total > 0);

  return { totals, total, days, avgGivers, hearts, awards, balance, board };
}

// Corrida dos corações: acumulado de ❤️ por convidado ao fim de cada dia.
export function heartRace({ queridometro, social }: SocialInput) {
  const days = social?.days ?? [];
  const people = queridometro.filter((guest) => count(guest.counts, 'heart') > 0).map(person);
  const running = new Map(people.map((guest) => [guest.id, 0]));
  const frames = days.map((day) => {
    for (const guest of people) running.set(guest.id, (running.get(guest.id) ?? 0) + count(day.counts?.[guest.id], 'heart'));
    return { day: day.day, values: new Map(running) };
  });
  const leaders = frames.map((frame) => {
    let best: string | null = null;
    let value = 0;
    for (const guest of people) {
      const current = frame.values.get(guest.id) ?? 0;
      if (current > value) { best = guest.id; value = current; }
    }
    return best;
  });
  const leadDays = new Map<string, number>();
  for (const leader of leaders) if (leader) leadDays.set(leader, (leadDays.get(leader) ?? 0) + 1);
  return { people, frames, leaders, leadDays };
}

export function actionStats(social: CinemaSocial | null) {
  const guests: CinemaGuest[] = social?.guests ?? [];
  const totals = Object.fromEntries(guestActions.map(({ id }) => [id, guests.reduce((sum, guest) => sum + count(guest.actionCounts, id), 0)])) as Record<GuestAction, number>;
  const total = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const awards = guestActions.map(({ id }) => ({ id, top: topBy(guests, (guest) => count(guest.actionCounts, id)) }))
    .filter((award) => award.top.length > 0);
  const liked = topBy(guests, (guest) => guest.likeCount);
  const targeted = guests.map((guest) => ({
    ...person(guest), counts: guest.actionCounts,
    value: guestActions.reduce((sum, { id }) => sum + count(guest.actionCounts, id), 0),
  })).filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, 10);
  return { totals, total, awards, liked, targeted, likes: guests.reduce((sum, guest) => sum + guest.likeCount, 0) };
}

// ---------------------------------------------------------------- Linhas do tempo

export function queridoNumbersTimeline() {
  const titleEnd = 2.2;
  const cardAt = (index: number) => titleEnd + 0.3 + index * 0.28;
  const summaryAt = cardAt(8) + 1.4;
  return { titleEnd, cardAt, summaryAt, total: summaryAt + 4.2 };
}

export function heartRaceTimeline(input: SocialInput) {
  const race = heartRace(input);
  const titleEnd = 2.2;
  const step = Math.min(0.95, Math.max(0.42, 12 / Math.max(1, race.frames.length)));
  const raceStart = titleEnd + 0.6;
  const raceEnd = raceStart + Math.max(0, race.frames.length - 1) * step;
  return { race, titleEnd, step, raceStart, raceEnd, total: raceEnd + 4.6 };
}

export function queridoPodiumTimeline(input: SocialInput) {
  const stats = queridometroStats(input);
  const titleEnd = 2.2;
  const step = 2.7;
  const count = stats.hearts.length;
  // O 3º lugar aparece primeiro e o 1º por último.
  const revealAt = (rank: number) => titleEnd + 0.6 + (count - 1 - rank) * step;
  const podiumEnd = count ? revealAt(0) + 4.2 : titleEnd;
  const balanceAt = podiumEnd + 0.4;
  const total = stats.balance ? balanceAt + 7.2 : podiumEnd + 0.4;
  return { stats, titleEnd, step, revealAt, podiumEnd, balanceAt, total };
}

export function emojiAwardsTimeline(input: SocialInput) {
  const { awards } = queridometroStats(input);
  const titleEnd = 2.4;
  const per = 5;
  const awardAt = (index: number) => titleEnd + 0.4 + index * per;
  return { awards, titleEnd, per, awardAt, total: awardAt(awards.length) + 0.4 };
}

export function queridoBoardTimeline(input: SocialInput) {
  const { board } = queridometroStats(input);
  const titleEnd = 2.2;
  const tileAt = (index: number) => titleEnd + 0.3 + index * 0.11;
  return { board, titleEnd, tileAt, total: tileAt(board.length) + 5.4 };
}

export function actionsTimeline(social: CinemaSocial | null) {
  const stats = actionStats(social);
  const titleEnd = 2.2;
  const chipAt = (index: number) => titleEnd + 0.3 + index * 0.36;
  const totalAt = chipAt(guestActions.length) + 1;
  const per = 5.4;
  const awardAt = (index: number) => totalAt + 3.2 + index * per;
  return { stats, titleEnd, chipAt, totalAt, per, awardAt, total: awardAt(stats.awards.length) + 0.4 };
}

export function actionsBoardTimeline(social: CinemaSocial | null) {
  const stats = actionStats(social);
  const likedAt = 0.4;
  const likedEnd = stats.liked.length ? likedAt + 6.4 : 0;
  const titleAt = likedEnd + 0.2;
  const titleEnd = titleAt + 2.2;
  const per = 0.42;
  const rowAt = (index: number) => titleEnd + (stats.targeted.length - 1 - index) * per;
  const total = stats.targeted.length ? rowAt(0) + 5.2 : likedEnd + 0.4;
  return { stats, likedAt, likedEnd, titleAt, titleEnd, per, rowAt, total };
}
