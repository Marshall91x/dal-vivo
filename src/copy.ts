import brand from './theme/brand.json';

// All user-facing Italian copy lives here (AGENTS.md §1).
export const copy = {
  appName: brand.name,
  waiting: {
    title: 'Il talk sta per iniziare',
    privacy: 'Voti anonimi, cancellati dopo il talk',
  },
  connecting: 'Collegamento in corso',
  // Phase titles, shown on the big screen and on phones until DV-05 and DV-06 add their screens.
  phaseTitles: {
    waiting: 'Attesa',
    survey: 'Sondaggio',
    candidates: 'Chi assumereste?',
    reveal: 'Rivelazione',
  },
  // Survey (SPEC S5); option keys match the votes migration.
  survey: {
    question: "Quanto usi l'AI nel tuo lavoro?",
    options: {
      never: 'Mai',
      sometimes: 'Qualche volta',
      daily: 'Ogni giorno',
      cant_live_without: 'Non posso più farne a meno',
    },
  },
  // Phones never see results, only the fate of their own vote (SPEC S9).
  vote: {
    saved: 'Voto registrato ✓',
    failed: 'Voto non registrato, riprova',
    closed: 'Votazione chiusa',
  },
  // Presenter view on the big screen (SPEC S2, S4, S11).
  presenter: {
    scanHint: 'Inquadra il QR per partecipare',
    connectedDevices: (count: number) =>
      count === 1 ? '1 persona collegata' : `${count} persone collegate`,
    closed: 'Fase chiusa',
    votes: (count: number) => (count === 1 ? '1 voto' : `${count} voti`),
    optionShare: (label: string, percent: number) => `${label}: ${percent}%`,
    previous: 'Fase precedente',
    next: 'Fase successiva',
    close: 'Chiudi fase',
    reset: 'Azzera tutto',
    resetQuestion: 'Azzerare tutto? I voti vengono cancellati e tutti tornano in attesa.',
    resetConfirm: 'Sì, azzera',
    resetCancel: 'Annulla',
    invalidLink: 'Link presentatore non valido',
    commandFailed: 'Comando non riuscito, riprova',
  },
} as const;
