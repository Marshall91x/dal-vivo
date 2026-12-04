import brand from './theme/brand.json';

// All user-facing Italian copy lives here (AGENTS.md §1).
export const copy = {
  appName: brand.name,
  waiting: {
    title: 'Il talk sta per iniziare',
    privacy: 'Voti anonimi, cancellati dopo il talk',
  },
  connecting: 'Collegamento in corso',
  // Phase titles; each phase gets its full screen in DV-04, DV-05 and DV-06.
  phaseTitles: {
    survey: 'Sondaggio',
    candidates: 'Chi assumereste?',
    reveal: 'Rivelazione',
  },
} as const;
