export type Option = { id: string; label: string };

export type Theme = {
  id: string;
  title: string;
  description: string | null;
  author: string;
  options: Option[];
  selectedOptionId: string | null;
};

type DashboardBase = {
  viewer: { id: string; name: string };
  now: string;
  closeAt: string;
  revealAt: string;
};

export type Ballot = DashboardBase & {
  phase: 'open' | 'waiting';
  themes: Theme[];
  participants: string[];
  highlightThemeId: string | null;
};

export type ThemeResult = {
  id: string;
  title: string;
  description: string | null;
  author: string;
  winners: { label: string; votes: number }[];
  totalVotes: number;
  highlightVotes: number;
  highlightPosition: number | null;
};

export type Results = DashboardBase & {
  phase: 'revealed';
  ranking: { name: string; wins: number; position: number }[];
  results: ThemeResult[];
};

export type Dashboard = Ballot | Results;
export type ActionState = { error?: string; ok?: boolean };
