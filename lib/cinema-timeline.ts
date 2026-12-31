import {
  actionsBoardTimeline, actionsTimeline, emojiAwardsTimeline, heartRaceTimeline, queridoBoardTimeline,
  queridoNumbersTimeline, queridoPodiumTimeline,
} from '@/lib/cinema-social';
import type { AwardsResults, CinemaSocial, Duel, QueridometroTotal } from '@/lib/types';

export type CinemaData = {
  ranking: AwardsResults['ranking'];
  mostVoted: AwardsResults['mostVoted'];
  results: AwardsResults['results'];
  duels: Duel[];
  queridometro: QueridometroTotal[];
  social: CinemaSocial | null;
  ceremonyLabel?: string;
  simulated: boolean;
};

export type SceneId = 'intro' | 'stats' | 'house' | 'mostVoted' | 'themes'
  | 'queridometro' | 'heartRace' | 'queridoPodium' | 'emojiAwards' | 'queridoBoard'
  | 'actions' | 'actionsBoard' | 'duels' | 'finale';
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

export function buildScenes(data: CinemaData): SceneSpec[] {
  const scenes: SceneSpec[] = [
    { id: 'intro', duration: 9.5 },
    { id: 'stats', duration: 6.2 },
    { id: 'house', duration: houseTimeline(data).total },
    { id: 'mostVoted', duration: mostVotedTimeline(data).total },
  ];
  if (data.results.length) scenes.push({ id: 'themes', duration: themesTimeline(data).total });
  if (data.queridometro.some((guest) => Object.values(guest.counts).some(Boolean))) {
    scenes.push({ id: 'queridometro', duration: queridoNumbersTimeline().total });
    const race = heartRaceTimeline(data);
    if (race.race.frames.length > 1 && race.race.people.length) scenes.push({ id: 'heartRace', duration: race.total });
    const podium = queridoPodiumTimeline(data);
    if (podium.stats.hearts.length || podium.stats.balance) scenes.push({ id: 'queridoPodium', duration: podium.total });
    const awards = emojiAwardsTimeline(data);
    if (awards.awards.length) scenes.push({ id: 'emojiAwards', duration: awards.total });
    scenes.push({ id: 'queridoBoard', duration: queridoBoardTimeline(data).total });
  }
  const actions = actionsTimeline(data.social);
  if (actions.stats.total > 0) scenes.push({ id: 'actions', duration: actions.total });
  const actionsBoard = actionsBoardTimeline(data.social);
  if (actionsBoard.stats.liked.length || actionsBoard.stats.targeted.length) {
    scenes.push({ id: 'actionsBoard', duration: actionsBoard.total });
  }
  if (data.duels.length) scenes.push({ id: 'duels', duration: duelsTimeline(data).total });
  scenes.push({ id: 'finale', duration: Infinity });
  return scenes;
}
