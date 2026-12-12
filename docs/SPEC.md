# «Dal vivo» — specifica

App web (Expo/React Native, export web) usata dal pubblico del talk tramite QR. Il talk è il 12/12/2026, con 4 repliche per pubblici diversi fino al 22/12/2026. Dati anonimi, azzerati prima di ogni replica; tutto cancellato entro il 29/12/2026.

## Decisioni

| # | Decisione |
|---|---|
| S1 | Fasi guidate dal presentatore: `attesa → sondaggio → voto candidati → rivelazione`. Ogni telefono segue la fase in tempo reale. |
| S2 | Vista presentatore su link segreto (codice lungo nell'URL). Cambio fase e reset consentiti solo dal backend a chi presenta il codice. Nessun login. |
| S3 | Identificativo anonimo per dispositivo (salvato nel browser). Un voto per fase, modificabile finché la fase è aperta. Incognito = doppio voto: accettato. |
| S4 | Bottone «Azzera tutto» con conferma: cancella i voti e riporta tutti in `attesa`. |
| S5 | Sondaggio: «Quanto usi l'AI nel tuo lavoro?» — Mai · Qualche volta · Ogni giorno · Non posso più farne a meno. |
| S6 | Identità «Software Industriale» delle slide (DV-09): tema scuro con grigi e accento rosso, rosso chiaro per i testi rossi (contrasto AA), font Inter. Logo solo sullo schermo grande, mai sui telefoni. Mobile-first: bottoni grandi, una domanda per schermata. Testi in italiano. |
| S7 | Pagina di attesa: «Voti anonimi, cancellati dopo il talk». Progetto Supabase, repo GitHub e progetto Vercel cancellati entro il 29/12 (S24). |
| S8 | < 150 persone: realtime Supabase (piano free, limite 200 connessioni). |
| S9 | Telefono: solo lo stato del proprio voto («Voto registrato ✓», «Voto non registrato, riprova», «Votazione chiusa»), mai i risultati. Schermo grande: conteggio voti in diretta «N voti su M collegati» (M è il massimo di telefoni collegati durante la fase), percentuali solo alla chiusura della fase. |
| S10 | Voto candidati: due card con la pagella reale (vedi sotto). |
| S11 | Schermo grande in `attesa`: QR enorme, contatore persone collegate, frase sui dati. |
| S12 | Rivelazione: testo fisso «Questa app l'hanno costruita N agenti in X ore, con Y giri di revisione» con numeri reali inseriti a fine costruzione. |
| S13 | Solo web (Vercel). Nessun APK, nessuno store. |
| S14 | Reazioni live: solo issue, costruita dal vivo il 12/12. |
| S15 | Playwright approvato per E2E. |
| S16 | Nome «Dal vivo», URL `dalvivo.vercel.app` (fallback `dalvivo-talk`). |
| S17 | Test unitari con Jest (`jest-expo`) e React Native Testing Library. |
| S18 | Stile con NativeWind; nome e palette in un'unica fonte (`src/theme/brand.json`). |
| S19 | Schema Supabase solo tramite migrazioni versionate nel repo. |
| S20 | Repo pubblico su GitHub (`Marshall91x/dal-vivo`), cancellato dopo il talk. Vercel collegato al repo: produzione da `develop`, anteprima per ogni PR. CI con GitHub Actions. |
| S21 | Il talk si ripete 5 volte (12/12 e 4 repliche fino al 22/12) per pubblici diversi: stesso contenuto e stesse votazioni; i voti di ogni replica sono separati. |
| S22 | Prima di ogni replica si usa «Azzera tutto»; non si conservano i risultati tra una replica e l'altra. |
| S23 | Supabase gratuito va in pausa dopo 7 giorni senza attività: un ping giornaliero da GitHub Actions lo tiene attivo fino al 22/12; la mattina di ogni talk si controlla a mano. |
| S24 | Demo dal vivo (DV-08) a ogni replica: l'agente apre una PR, il pubblico prova le reazioni dall'anteprima Vercel della PR tramite un secondo QR; dopo il talk la PR si chiude senza merge e il branch si cancella. La produzione non riceve mai la DV-08. |

## Pagella dei candidati (dati reali, esperimento del 27/11/2026)

| | Candidato 1 | Candidato 2 |
|---|---|---|
| Il login funziona | ✓ | ✓ |
| Usa le librerie e lo stile dell'azienda | ✗ | ✓ |
| La chiave d'accesso è cifrata e protetta | ✗ | ✓ |
| L'indirizzo del server non è scritto nel codice | ✗ | ✓ |
| I testi si cambiano senza toccare il codice | ✗ | ✓ |
| Test automatici | 4 | 20 |

## Issue (fette verticali, in ordine)

1. **Impalcatura** — progetto Expo web, AGENTS.md (derivato dalle regole dei nostri progetti Expo), tema scuro con NativeWind, CI GitHub Actions, deploy Vercel collegato al repo di una pagina «Il talk sta per iniziare».
2. **Fasi condivise** — stato della fase su Supabase, telefoni che seguono la fase in realtime, contatore persone collegate.
3. **Vista presentatore** — link segreto, cambio fase protetto lato backend, QR enorme, «Azzera tutto» con conferma.
4. **Sondaggio** — voto anonimo per dispositivo, modificabile a fase aperta; «Voto registrato ✓»; schermo grande: conteggio live, percentuali alla chiusura.
5. **Voto candidati** — card con la pagella, *riusando* il meccanismo di voto della issue 4 (controllo di qualità: niente duplicazione).
6. **Rivelazione** — pagina finale con i numeri reali.
7. **E2E Playwright** — presentatore + due telefoni simulati attraversano tutte le fasi.
8. **Reazioni live** *(lasciata aperta: demo del 12/12)* — 5 emoji fisse 👏 🔥 🤯 😂 ❤️, max 1/secondo per dispositivo, volano dal basso sullo schermo grande.

## Pipeline per ogni issue

grilling (se servono decisioni) → TDD (skill implement) → revisione Standards + Spec con il modello principale → correzioni → PR approvata da chi presenta il talk. Tutto tracciato su GitHub (PR, CI, commento con la tabella dei giri di revisione) per la timeline del talk; annotare per ogni issue: durata, giri di revisione, rilievi (servono per S12 e per il talk). Dalla DV-01 alla DV-03 i revisori erano 4 (Standards + Spec × 2 modelli, con riconciliazione senza voto); dal 5/12/2026 rivede solo il modello principale: i giri con due modelli costavano molto e, dopo i primi, trovavano solo casi limite.
