# Messa in produzione

> Su **Altervista** (PHP e MySQL, File Manager) seguire [altervista.md](altervista.md). Qui sotto: server Node in un contenitore.

## 1. Server e web app

Un solo contenitore serve API e web app. Il database è un file SQLite nel volume `/dati`.

```bash
docker build -t security-board --build-arg VITE_EXTENSION_ID=<id-estensione> .
docker run -d -p 127.0.0.1:3000:3000 -v sb-dati:/dati \
  -e APP_ORIGIN=https://<dominio> \
  -e SMTP_URL=<smtps://utente:password@host:porta> \
  -e MAIL_FROM='Security Board <no-reply@<dominio>>' \
  -e DIETRO_PROXY=1 \
  security-board
```

| Variabile | Obbligatoria | Significato |
|---|---|---|
| `APP_ORIGIN` | sì | indirizzo pubblico della web app, con `https` |
| `SMTP_URL` | sì | invio di conferme e recupero password |
| `MAIL_FROM` | no | mittente |
| `DIETRO_PROXY` | con reverse proxy | `1` se davanti c'è **un solo** proxy che aggiunge `X-Forwarded-For` |

Davanti serve un reverse proxy con HTTPS (Caddy, nginx o quello dell'hosting): i cookie di sessione vengono inviati solo su connessione cifrata. Non esporre la porta 3000 direttamente.

Copia di sicurezza: salvare periodicamente il volume `sb-dati` (a contenitore fermo, oppure con `sqlite3 security-board.db ".backup copia.db"`).

> Il `Dockerfile` non è stato provato con Docker, non disponibile sulla macchina di sviluppo. Sono stati provati a parte l'installazione senza dipendenze di sviluppo e l'avvio del server in modalità produzione.

## 2. Estensione

L'ID viene assegnato dallo store al primo caricamento: caricare il pacchetto, leggere l'ID e ricostruire il contenitore con `VITE_EXTENSION_ID`.

```bash
APP_ORIGIN=https://<dominio> API_URL=https://<dominio> npm run pacchetto
```

Il pacchetto è `dist/security-board.zip`. Il comando si rifiuta di produrlo con indirizzi locali o senza HTTPS; non include la chiave di sviluppo né i domini di prova. Richiede il comando `zip`.

## 3. Chrome Web Store

1. Registrare l'account sviluppatore (quota una tantum).
2. Caricare lo zip; compilare la scheda con [store/scheda.md](../store/scheda.md) e le giustificazioni con [store/permessi.md](../store/permessi.md).
3. Indicare l'URL pubblico dell'informativa: `https://<dominio>/privacy`.
4. Aggiungere almeno uno screenshot 1280×800.

L'accesso a tutti i siti comporta di norma una revisione più lunga. Per il rilascio del 31 dicembre 2026 conviene inviare **entro il 24 dicembre**; l'approvazione nei tempi non è garantita.

## Prima di pubblicare

- [ ] Titolare e contatto inseriti in `docs/privacy.md` e nella pagina Privacy della web app
- [ ] Revisione legale dell'informativa
- [ ] Verificata la licenza d'uso dell'elenco Phishing.Database per le fonti a monte (issue #2315 del progetto)
