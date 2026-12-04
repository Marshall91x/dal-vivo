import brand from './theme/brand.json';

// All user-facing Italian copy lives here (AGENTS.md §1).
export const copy = {
  appName: brand.name,
  waiting: {
    title: 'Il talk sta per iniziare',
    privacy: 'Voti anonimi, cancellati dopo il talk',
  },
} as const;
