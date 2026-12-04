# Dal vivo

App web del talk del 12/12/2026: il pubblico la apre da QR per votare durante l'intervento.
Specifica: [`docs/SPEC.md`](docs/SPEC.md). Regole per gli agenti: [`AGENTS.md`](AGENTS.md).

## Sviluppo

```bash
cp .env.example .env   # poi compila i valori
npm install
npm run web            # server di sviluppo
```

Verifiche: `npm run typecheck`, `npm run lint`, `npm test`, `npm run export:web`.

## Deploy (Vercel, da CLI)

Una tantum: `npm i -g vercel` e `vercel login`.

```bash
npm run export:web
vercel deploy dist --prod
```

Le variabili `EXPO_PUBLIC_*` vengono incorporate nel bundle al momento dell'export, quindi
l'export va fatto con il `.env` corretto.
