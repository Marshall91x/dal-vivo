import brand from './theme/brand.json';

// The only place for the reveal numbers (SPEC S12): written by hand with the real figures at the
// end of construction (DV-01 to DV-07 and DV-09; DV-08 is the live demo), never computed live. Agents: sub-agents launched in the
// session transcripts. Hours: commit sessions split at 45-minute gaps, plus 30 minutes each before
// the first commit. Review rounds: the tables on the pull requests.
const buildStats = { agents: 81, hours: 10.5, reviewRounds: 23 };

// All user-facing Italian copy lives here (AGENTS.md §1).
export const copy = {
  appName: brand.name,
  waiting: {
    title: 'Il talk sta per iniziare',
    privacy: 'Voti anonimi, cancellati dopo il talk',
  },
  connecting: 'Collegamento in corso',
  // Phase titles, shown on the presenter's big screen.
  phaseTitles: {
    waiting: 'Attesa',
    survey: 'Sondaggio',
    candidates: 'Voto candidati',
  },
  reveal:
    `Questa app l'hanno costruita ${buildStats.agents} agenti ` +
    `in ${buildStats.hours.toLocaleString('it-IT')} ore, ` +
    `con ${buildStats.reviewRounds} giri di revisione`,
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
  // Candidates vote (SPEC S10): the report card of the 27/11 experiment, values per option key.
  // Option keys match the votes migration.
  candidates: {
    question: 'Chi scegliereste?',
    options: {
      candidate_1: 'Candidato 1',
      candidate_2: 'Candidato 2',
    },
    reportCard: [
      { label: 'Il login funziona', values: { candidate_1: true, candidate_2: true } },
      {
        label: "Usa le librerie e lo stile dell'azienda",
        values: { candidate_1: false, candidate_2: true },
      },
      {
        label: "La chiave d'accesso è cifrata e protetta",
        values: { candidate_1: false, candidate_2: true },
      },
      {
        label: "L'indirizzo del server non è scritto nel codice",
        values: { candidate_1: false, candidate_2: true },
      },
      {
        label: 'I testi si cambiano senza toccare il codice',
        values: { candidate_1: false, candidate_2: true },
      },
      { label: 'Test automatici', values: { candidate_1: 4, candidate_2: 20 } },
    ],
  },
  // Any report card line; ✓ and ✗ are spoken as words, screen readers read symbol names.
  reportCard: {
    yes: { mark: '✓', spoken: 'sì' },
    no: { mark: '✗', spoken: 'no' },
    rowSpoken: (label: string, value: string) => `${label}: ${value}`,
  },
  // Phones never see results, only the fate of their own vote (SPEC S9).
  vote: {
    saved: 'Voto registrato ✓',
    failed: 'Voto non registrato, riprova',
    closed: 'Votazione chiusa',
  },
  // Live reactions (DV-08): spoken names of the five emoji, keyed by the emoji sent.
  reactions: {
    bar: 'Reazioni',
    labels: {
      '👏': 'Applauso',
      '🔥': 'Fuoco',
      '🤯': 'Testa che esplode',
      '😂': 'Risata',
      '❤️': 'Cuore',
    },
  },
  // Presenter view on the big screen (SPEC S2, S4, S11).
  presenter: {
    logo: 'Software Industriale',
    scanHint: 'Inquadra il QR per partecipare',
    connectedDevices: (count: number) =>
      count === 1 ? '1 persona collegata' : `${count} persone collegate`,
    closed: 'Fase chiusa',
    votes: (count: number) => (count === 1 ? '1 voto' : `${count} voti`),
    // Under the vote count: the most devices connected during the phase.
    ofConnected: (count: number) => (count === 1 ? 'su 1 collegato' : `su ${count} collegati`),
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
