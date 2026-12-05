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
    waiting: 'Attesa',
    survey: 'Sondaggio',
    candidates: 'Chi assumereste?',
    reveal: 'Rivelazione',
  },
  // Presenter view on the big screen (SPEC S2, S4, S11).
  presenter: {
    scanHint: 'Inquadra il QR per partecipare',
    connectedDevices: (count: number) =>
      count === 1 ? '1 persona collegata' : `${count} persone collegate`,
    closed: 'Fase chiusa',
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
