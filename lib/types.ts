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
  likeCount: number;
  liked: boolean;
  canSeed: boolean;
};

export type GuestList = { viewer: DashboardBase['viewer']; guests: GuestProfile[] };
