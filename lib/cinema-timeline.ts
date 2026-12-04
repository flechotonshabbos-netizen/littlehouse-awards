import type { AwardsResults, Duel, QueridometroTotal } from '@/lib/types';

export type CinemaData = {
  ranking: AwardsResults['ranking'];
  mostVoted: AwardsResults['mostVoted'];
  results: AwardsResults['results'];
  duels: Duel[];
  queridometro: QueridometroTotal[];
  ceremonyLabel?: string;
  simulated: boolean;
};

export type SceneId = 'intro' | 'stats' | 'house' | 'mostVoted' | 'themes' | 'queridometro' | 'duels' | 'finale';
export type SceneSpec = { id: SceneId; duration: number };

// Cenas que precisam ser vistas antes de liberar o botão de pular.
export const requiredScenes: SceneId[] = ['house', 'mostVoted'];

export function housePodium(data: CinemaData) {
  return data.ranking.filter((person) => person.wins > 0).slice(0, 3);
}

export function houseTimeline(data: CinemaData) {
  const podium = housePodium(data);
  const others = data.ranking.slice(podium.length);
  const titleEnd = 2.4;
  const perOther = 0.24;
  const othersEnd = podium.length && others.length ? titleEnd + others.length * perOther + 1.1 : titleEnd;
  const podiumStart = othersEnd + 0.7;
  const step = 3.9;
  // O último colocado do pódio é revelado primeiro; o 1º lugar por último.
  const revealAt = (place: number) => podiumStart + 0.5 + step * (podium.length - place + 1);
  const total = podium.length ? podiumStart + 0.5 + step * podium.length + 5.2 : titleEnd + 2.6;
  return { podium, others, titleEnd, perOther, othersEnd, podiumStart, step, revealAt, total };
}

export function mostVotedTimeline(data: CinemaData) {
  const rows = data.mostVoted;
  const titleEnd = 2.2;
  const per = 0.42;
  const growth = 1.1;
  const total = rows.length ? titleEnd + rows.length * per + growth + 4.2 : titleEnd + 2.4;
  return { rows, titleEnd, per, growth, total };
}

export function themesTimeline(data: CinemaData) {
  const podium = data.results.some((theme) => theme.relevancePosition !== null);
  const intro = 2.4;
  const podiumDuration = podium ? 12.5 : 0;
  const perTheme = 5.4;
  const total = intro + podiumDuration + data.results.length * perTheme + 1.2;
  return { podium, intro, podiumDuration, perTheme, total };
}

export function duelsTimeline(data: CinemaData) {
  const intro = 2.4;
  const perDuel = 6.2;
  return { intro, perDuel, total: intro + data.duels.length * perDuel + 0.8 };
}

export function queridometroTimeline(data: CinemaData) {
  const ranked = [...data.queridometro].filter((guest) => (guest.counts.heart ?? 0) > 0);
  const titleEnd = 2.6;
  const per = 2.1;
  const topCount = Math.min(3, ranked.length);
  const awardsStart = titleEnd + topCount * per + 1.2;
  return { ranked, titleEnd, per, topCount, awardsStart, total: awardsStart + 3 * 2.6 + 1.6 };
}

export function buildScenes(data: CinemaData): SceneSpec[] {
  const scenes: SceneSpec[] = [
    { id: 'intro', duration: 9.5 },
    { id: 'stats', duration: 6.2 },
    { id: 'house', duration: houseTimeline(data).total },
    { id: 'mostVoted', duration: mostVotedTimeline(data).total },
  ];
  if (data.results.length) scenes.push({ id: 'themes', duration: themesTimeline(data).total });
  if (data.queridometro.some((guest) => Object.values(guest.counts).some(Boolean))) {
    scenes.push({ id: 'queridometro', duration: queridometroTimeline(data).total });
  }
  if (data.duels.length) scenes.push({ id: 'duels', duration: duelsTimeline(data).total });
  scenes.push({ id: 'finale', duration: Infinity });
  return scenes;
}
