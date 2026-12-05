# Dal vivo

App web del talk del 12/12/2026: il pubblico la apre da QR per votare durante l'intervento.
Specifica: [`docs/SPEC.md`](docs/SPEC.md). Regole per gli agenti: [`AGENTS.md`](AGENTS.md).

## Sviluppo

```bash
cp .env.example .env   # poi compila i valori
npm install
npm run web            # server di sviluppo
```

Verifiche (le stesse della GitHub Action `verify`): `npm run typecheck`, `npm run lint`,
`npm test`, `npm run export:web`.

## Deploy (Vercel)

Il progetto Vercel `dalvivo` è collegato a questo repo (SPEC S20):

- ogni push su `develop` pubblica in produzione su https://dalvivo.vercel.app;
- ogni pull request riceve un'anteprima con il suo URL.

Vercel costruisce l'app con `vercel.json` (`npm run export:web` → `dist`). Le variabili
`EXPO_PUBLIC_*` vengono incorporate nel bundle durante quella build e si leggono quindi dalle
impostazioni del progetto Vercel (Settings → Environment Variables), non dal `.env` locale.
Su Vercel il `.env` locale non esiste (è escluso da Git): in locale invece Expo lo legge durante `npm run web` ed `export:web`.

## Supabase

Lo schema vive solo nelle migrazioni di `supabase/migrations/` (SPEC S19). Per applicarle al
progetto remoto: `supabase link --project-ref <project-ref>` e poi `supabase db push`.

La GitHub Action `keep-alive` interroga Supabase ogni giorno fino al 22/12 (SPEC S23), così il
progetto gratuito non va in pausa tra una replica e l'altra. Legge dalle impostazioni del repo
la variabile `SUPABASE_URL` e il secret `SUPABASE_KEY` (la chiave publishable).

## Vista presentatore

Lo schermo grande si apre con il link segreto `https://dalvivo.vercel.app/#presenter=<codice>`
(SPEC S2). Il codice sta dopo `#`: il browser non lo manda a Vercel, quindi non finisce nei suoi
log, e l'app lo toglie subito dalla barra degli indirizzi. Poi l'app lo invia solo alle funzioni
`presenter_*` di Supabase, che rifiutano ogni comando senza il codice giusto. Non è nel repo né
nel bundle: sul database c'è solo il suo SHA-256.

Sul proiettore apri il link in un profilo del browser dedicato (o in una finestra privata): l'app
pulisce la barra degli indirizzi, ma la cronologia del browser e i suggerimenti possono ricordare
l'indirizzo completo.

Per impostarlo o cambiarlo:

```bash
code=$(openssl rand 32 | base64 | tr '+/' '-_' | tr -d '=')
echo "$code"   # copialo subito in un posto privato: sul database resta solo l'hash
hash=$(printf '%s' "$code" | shasum -a 256 | cut -d' ' -f1)
supabase db query --linked "insert into private.presenter_code (code_hash) values (decode('$hash', 'hex'))
  on conflict (id) do update set code_hash = excluded.code_hash"
```
