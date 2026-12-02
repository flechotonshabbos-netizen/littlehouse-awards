export type Option = {
  id: string;
  label: string;
  freeNameCollision: boolean;
  nomineeId: string | null;
  photoId: string | null;
};
export type Nominee = { id: string; name: string };

export type Theme = {
  id: string;
  title: string;
  description: string | null;
  author: string;
  authorPhotoId: string | null;
  options: Option[];
  selectedOptionId: string | null;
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
export type OrganizerTheme = { id: string; title: string; author: string; voteCount: number; highlightVotes: number };

export type Ballot = DashboardBase & {
  phase: 'open' | 'waiting';
  themes: Theme[];
  nominees: Nominee[];
  highlightThemeId: string | null;
};

export type ThemeResult = {
  id: string;
  title: string;
  description: string | null;
  author: string;
  authorPhotoId: string | null;
  winners: (Option & { votes: number })[];
  totalVotes: number;
  highlightVotes: number;
  highlightPosition: number | null;
};

export type Results = DashboardBase & {
  phase: 'revealed';
  ceremonyDate: string;
  ranking: { id: string; name: string; wins: number; position: number }[];
  results: ThemeResult[];
};

export type Dashboard = Ballot | Results;
export type ActionState = { error?: string; ok?: boolean };

export type GuestProfile = {
  id: string;
  name: string;
  photoId: string | null;
  likeCount: number;
  liked: boolean;
  canSeed: boolean;
};

export type GuestList = { viewer: DashboardBase['viewer']; guests: GuestProfile[] };
