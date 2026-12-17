# Security Board

Estensione per Chrome (e Edge, Brave) che avvisa dei rischi mentre si naviga e insegna a riconoscerli con punti, badge e missioni di un minuto. Con una web app per vedere i propri progressi.

## Struttura

| Cartella | Contenuto |
|---|---|
| `packages/core` | dominio: analisi delle pagine, punti, indicatori, missioni |
| `packages/extension` | estensione Manifest V3 |
| `apps/web` | web app (React) |
| `apps/server` | account, condivisione facoltativa, classifica (Fastify + SQLite) |
| `e2e` | prove in un Chromium vero |

## Requisiti

Node.js 26 o successivo (usa `node:sqlite` e `crypto.argon2` integrati).

## Provare in locale

```bash
npm install
npm run build
npm start -w @sb/server        # API su http://localhost:3000
npm run dev -w @sb/web         # in un altro terminale: web app su http://localhost:5173
```

Poi in `chrome://extensions` attivare la «Modalità sviluppatore», scegliere «Carica estensione non pacchettizzata» e indicare `packages/extension/dist`.

Senza `SMTP_URL` le email (conferma e recupero password) compaiono nel terminale del server: copiare da lì il link.

## Verifiche

```bash
npm test                          # test unitari e di integrazione
npm run typecheck
npx playwright install chromium   # solo la prima volta
npx playwright test               # percorso completo in Chromium (porte 4180-4182)
npm audit
```

I test end-to-end ricompilano l'estensione per la porta di prova: dopo, rieseguire `npm run build`.

## Pubblicazione

Vedi [docs/deploy.md](docs/deploy.md). Prima di pubblicare servono account sviluppatore Chrome, un dominio con HTTPS, un servizio SMTP, il nome del titolare del trattamento e una revisione legale di [docs/privacy.md](docs/privacy.md).

## Limiti noti

- Il rilevamento del phishing usa indizi e un elenco pubblico: può sbagliare in entrambi i sensi.
- Un'estensione non può ispezionare i certificati TLS: viene segnalata l'assenza di HTTPS, non un certificato scadente che il browser accetta.
- I punteggi sono calcolati nel browser: il server limita solo i valori implausibili, non può impedire a un utente di falsificare i propri.
- La cifratura locale non protegge da software malevolo già presente sul computer.
- Nei siti con suffissi come `co.uk` il confronto tra domini è approssimato.
- La classifica e la condivisione dipendono dal server; avvisi e missioni funzionano anche senza.
