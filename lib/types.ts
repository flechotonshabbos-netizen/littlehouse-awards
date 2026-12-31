import type { GuestAction } from '@/lib/guest-slaps';

export type Option = {
  id: string;
  label: string;
  freeNameCollision: boolean;
  nomineeId: string | null;
  photoId: string | null;
};
export type Nominee = { id: string; name: string };
export type RelevanceVote = -1 | 0 | 1;

export type Theme = {
  id: string;
  title: string;
  description: string | null;
  options: Option[];
  selectedOptionId: string | null;
  relevanceScore: number;
  myRelevanceVote: RelevanceVote;
  editOptions?: boolean;
};

export type PublicSchedule = {
  closeAt: string;
  revealAt: string;
};

type DashboardBase = PublicSchedule & {
  viewer: { id: string; name: string; isOrganizer: boolean };
  now: string;
};

export type OrganizerSchedule = PublicSchedule & { now: string; expiresAt: string; ceremonyDate: string };
export type OrganizerAccess = { name: string } & ({ status: 'locked' } | (OrganizerSchedule & { status: 'unlocked' }));
export type OrganizerTheme = { id: string; title: string; voteCount: number; relevanceScore: number };

export type Ballot = DashboardBase & {
  phase: 'open' | 'waiting';
  themes: Theme[];
  nominees: Nominee[];
};

export type ThemeResult = {
  id: string;
  title: string;
  description: string | null;
  winners: (Option & { votes: number })[];
  optionResults?: (Option & { votes: number })[];
  totalVotes: number;
  relevanceScore: number;
  relevancePosition: number | null;
};

export type AwardsResults = {
  ceremonyDate: string;
  ranking: { id: string; name: string; photoId: string | null; wins: number; position: number }[];
  mostVoted: { id: string; name: string; photoId: string | null; votes: number; position: number }[];
  results: ThemeResult[];
};

export type Results = DashboardBase & AwardsResults & { phase: 'revealed' };
export type GuestResults = Pick<DashboardBase, 'viewer' | 'now' | 'revealAt'> & (
  | { mode: 'locked' }
  | (Omit<AwardsResults, 'ceremonyDate'> & { mode: 'simulated' })
  | (AwardsResults & { mode: 'revealed' })
);
export type OrganizerPreview = AwardsResults & Pick<OrganizerSchedule, 'now' | 'expiresAt' | 'revealAt'> & { name: string };

export type Dashboard = Ballot | Results;
export type ActionState = { error?: string; ok?: boolean };

export type GuestProfile = {
  id: string;
  name: string;
  photoId: string | null;
  actionCounts: Partial<Record<GuestAction, number>>;
  canSeed: boolean;
};

export type GuestList = { viewer: DashboardBase['viewer']; guests: GuestProfile[] };

export const reactionSuggestions = ['🔥', '😂', '💀', '👏', '😱', '❤️', '👀', '🤡'] as const;
export type ReactionId = string;

const emojiSegmenter = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });
// Aceita exatamente um emoji (inclui bandeiras, tons de pele e sequências com ZWJ).
export function isSingleEmoji(value: string) {
  const segments = [...emojiSegmenter.segment(value)];
  return segments.length === 1 && value.length <= 20 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value);
}

export type ThemeSocial = {
  comments: { id: string; body: string; createdAt: string; mine: boolean }[];
  reactions: Partial<Record<ReactionId, number>>;
  myReactions: ReactionId[];
  pending?: number;
};
export type ThemeSocialData = { viewerId: string; themes: Record<string, ThemeSocial> };

export type DuelSide = { label: string; participantId: string | null; photoId: string | null; votes: number };
export type Duel = {
  id: string;
  title: string;
  auto: boolean;
  mine: boolean;
  endsOn: string | null;
  endsAt: string;
  closed: boolean;
  createdAt: string;
  myVote: 'a' | 'b' | null;
  a: DuelSide;
  b: DuelSide;
};
export type DuelList = {
  viewer: DashboardBase['viewer'];
  now: string;
  today: string;
  revealAt: string;
  guests: string[];
  duels: Duel[];
};

export const queridometroOptions = [
  { id: 'heart', emoji: '❤️', label: 'Coração' },
  { id: 'plant', emoji: '🌱', label: 'Planta' },
  { id: 'snake', emoji: '🐍', label: 'Cobra' },
  { id: 'bag', emoji: '🧳', label: 'Mala' },
  { id: 'vomit', emoji: '🤮', label: 'Vômito' },
  { id: 'bomb', emoji: '💣', label: 'Bomba' },
  { id: 'cookie', emoji: '🍪', label: 'Biscoito' },
  { id: 'broken', emoji: '💔', label: 'Coração partido' },
] as const;
export type QueridometroEmoji = typeof queridometroOptions[number]['id'];

export type QueridometroGuest = {
  id: string;
  name: string;
  photoId: string | null;
  mine: QueridometroEmoji | null;
  counts: Partial<Record<QueridometroEmoji, number>>;
};
export type QueridometroTotal = Omit<QueridometroGuest, 'mine'>;

// Dados agregados da apresentação: histórico do Queridômetro por dia e ações recebidas.
export type QueridometroDay = {
  day: string;
  givers: number;
  counts: Record<string, Partial<Record<QueridometroEmoji, number>> | undefined> | null;
};
export type CinemaGuest = {
  id: string;
  name: string;
  photoId: string | null;
  actionCounts: Partial<Record<GuestAction, number>>;
  likeCount: number;
};
export type CinemaSocial = { days: QueridometroDay[]; guests: CinemaGuest[] };
export type PublicCinema = {
  revealAt: string;
  results: AwardsResults;
  duels: Duel[];
  queridometro: QueridometroTotal[];
  social: CinemaSocial;
};
export type Queridometro = {
  viewer: DashboardBase['viewer'];
  today: string;
  day: string;
  previousDay: string | null;
  nextDay: string | null;
  guests: QueridometroGuest[];
};
