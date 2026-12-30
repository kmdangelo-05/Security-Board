# Security Board

<img src="apps/web/public/mascotte.png" alt="La mascotte di Security Board con uno scudo" width="200" align="right" />

Estensione per Chrome, Edge, Brave e Opera GX che avvisa dei rischi mentre si naviga e insegna a riconoscerli con punti, badge e missioni di un minuto. Una web app mostra i propri progressi e, per chi vuole, una classifica. La verifica automatica è in Chromium; l'estensione è stata provata anche su Opera GX nelle sue versioni più recenti. Edge e Brave restano da provare.

L'analisi delle pagine avviene **nel browser**: indirizzi e contenuti non vengono inviati al server.

![La dashboard della web app](docs/img/dashboard.png)

## Indice

- [Cosa fa](#cosa-fa)
- [Come è fatto](#come-è-fatto)
- [Installazione in locale](#installazione-in-locale)
- [Come si usa](#come-si-usa)
- [Punti, badge e classifica](#punti-badge-e-classifica)
- [Provare gli avvisi](#provare-gli-avvisi)
- [Messa in produzione](#messa-in-produzione)
- [Configurazione](#configurazione)
- [API del server](#api-del-server)
- [Sicurezza e privacy](#sicurezza-e-privacy)
- [Test](#test)
- [Problemi comuni](#problemi-comuni)
- [Limiti noti](#limiti-noti)
- [Documentazione](#documentazione)

## Cosa fa

| Rischio | Come viene riconosciuto | Azione proposta |
|---|---|---|
| Connessione senza HTTPS | la pagina è in `http://` (le reti locali sono escluse) | **Passa a HTTPS** |
| Phishing e truffe | indizi nella pagina (vedi sotto) | **Lascia la pagina** |
| Sito segnalato | il dominio è nell'elenco pubblico [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database), aggiornato ogni 12 ore | **Lascia la pagina** |
| Cookie di tracciamento | dopo «Accetta tutto» restano cookie di domini pubblicitari o di analisi | **Cancella traccianti** |

**Indizi di phishing.** Ognuno ha un peso e l'avviso scatta quando la somma raggiunge la soglia:

- indirizzo IP al posto del nome, o dominio con caratteri camuffati (`xn--`);
- il nome di un marchio noto in un dominio che non è il suo;
- password spedita a un dominio diverso da quello della pagina;
- testi che mettono fretta («il tuo account sarà sospeso»);
- collegamenti che mostrano un indirizzo e portano a un altro;
- falso allarme virus e finto supporto telefonico;
- inviti a incollare comandi in «Esegui» o nel terminale, anche travestiti da verifica «sei umano?».

**Come si comporta l'avviso**

- Cambia aspetto ogni volta (banner in alto, scheda in un angolo, finestra centrale, barra laterale), per non diventare invisibile con l'abitudine.
- Nelle minacce non gravi, se c'è un modulo, può comparire quando si clicca in un campo o si invia la password.
- Offre tre risposte: l'azione corretta, **Ignora**, **Sito sicuro, era un falso allarme**. Il falso allarme vale per quel sito e quel tipo di avviso; per phishing e siti segnalati vale solo fino al riavvio del browser.
- Con «Lascia la pagina» si torna indietro; se non c'è una pagina precedente, la scheda viene chiusa.
- «Scopri di più» apre una breve spiegazione.

**Nella web app**: indice di postura (da 0 a 100), andamento settimanale, punti, badge, 12 missioni divise in quattro categorie, impostazioni, esportazione e cancellazione dei dati.

## Come è fatto

```
pagina web ──► content script ──► service worker ──► archivio cifrato nel browser
                   (avviso)        (analisi, punti)         ▲
                                         │                  │ messaggi
                                         │ solo se attiva   │
                                         ▼ la condivisione  │
                                      server  ◄──────────  web app
                                   (account, classifica)
```

| Cartella | Contenuto |
|---|---|
| `packages/core` | dominio: analisi delle pagine, punti, indicatori, missioni |
| `packages/extension` | estensione Manifest V3 (avvisi, popup, service worker) |
| `apps/web` | web app (React + Vite) |
| `apps/server` | server Node (Fastify + SQLite): sviluppo, uso locale, contenitore |
| `apps/server-php` | lo stesso server in PHP + MySQL, per Altervista |
| `e2e` | prove in un Chromium vero |
| `scripts` | creazione dei pacchetti Windows e Altervista |
| `prove` | pagine finte per provare gli avvisi a mano |
| `docs`, `store` | guide, informativa, testi per il Chrome Web Store |

I due server espongono le stesse rotte: web app ed estensione non sanno quale stanno usando.

## Installazione in locale

### Cosa serve

- [Node.js](https://nodejs.org) 26 o successivo (controlla con `node -v`)
- Chrome, Edge, Brave o Opera GX
- Windows, macOS o Linux

### 1. Scaricare e compilare

Scarica il progetto (**Code → Download ZIP**, oppure `git clone`), apri un terminale **nella cartella del progetto** (quella che contiene `package.json`) e lancia:

```bash
npm install
npm run build
```

Su Windows, per andare nella cartella: `cd /d C:\percorso\della\cartella`.

### 2. Avviare

Servono **due terminali**, entrambi nella cartella del progetto. Lasciali aperti.

```bash
npm start -w @sb/server      # terminale 1: server sulla porta 3000
npm run dev -w @sb/web       # terminale 2: web app sulla porta 5173
```

Poi apri <http://localhost:5173> (non `127.0.0.1`: l'estensione risponde solo a `localhost`). Per fermare, `Ctrl+C` in ciascun terminale.

### 3. Caricare l'estensione

1. Da **releases**, scarica da **Estensione Security Board** il file `estensione.zip`.
2. Estrai il file
3. Apri `chrome://extensions`.
4. Attiva **Modalità sviluppatore** (in alto a destra).
5. Premi **Carica estensione non pacchettizzata**.
6. Scegli la cartella `estensione`, prima estratta.
7. Ricarica la pagina della web app.

Dopo ogni `npm run build` premi la freccia ↻ sulla scheda dell'estensione.

### 4. Creare l'account

1. Nella web app scegli **Crea un account** (email, pseudonimo, password di almeno 10 caratteri; bisogna avere almeno 14 anni).
2. **In locale non parte nessuna email.** Il link di conferma compare nel terminale 1, sotto la riga `[email per ...]`.
3. Apri il link nel browser, premi **Conferma** e accedi.

### Per chi non usa il terminale (Windows)

```bash
npm run pacchetto:windows
```

Produce `dist/SecurityBoard-Windows.zip`, che contiene tutto, Node compreso: si estrae, si carica la cartella `estensione` in Chrome una volta sola e poi si avvia con un doppio clic su **Avvia Security Board**. La conferma dell'account si apre da sola. Il pacchetto si crea su macOS o Linux (servono `zip` e la connessione per scaricare Node).

## Come si usa

L'estensione non ha niente da avviare: resta in silenzio e compare solo quando una pagina è rischiosa. L'icona nella barra mostra punti, giorni di fila e postura.

Primo esempio: apri `http://neverssl.com` (con `http://`). Compare «Connessione non cifrata». Premi **Passa a HTTPS**:

- se il sito ha HTTPS, ci vai e leggi «Ora sei su HTTPS»;
- se non ce l'ha (è il caso di neverssl), dopo qualche secondo leggi «Questo sito non ha HTTPS» e scegli se tornare indietro o restare.

## Punti, badge e classifica

### Punti

| Azione | Punti |
|---|---|
| Scegliere l'azione corretta su un avviso | da 10 a 15 |
| Rifiutare i cookie nel banner di un sito | 10 |
| Completare una missione (una sola volta) | 20 |
| Ignorare un avviso, solo in modalità competitiva con penalità attive | −5 |

Ogni sito dà punti **una volta al giorno** per tipo di scelta: ripetere lo stesso clic non li moltiplica, il giorno dopo lo stesso sito torna a valere.

### Badge

| Badge | Come si ottiene |
|---|---|
| Primo passo | primi punti |
| Tre di fila / Settimana sicura | 3 o 7 giorni consecutivi |
| Sentinella / Guardiano | 100 o 500 punti |
| Percorso completo | tutte le 12 missioni |

### Classifica

Si attiva da **Impostazioni**: modalità **Competitiva** e **condivisione del punteggio**. Senza entrambe non si compare.

- I punti vengono inviati al server appena cambiano, e comunque una volta al giorno.
- Si vedono i primi 20, ordinati per punti e, a parità, per pseudonimo.
- Il server accetta al massimo 10.000 punti al primo invio, poi 500 in più al giorno.
- Disattivando la condivisione, i dati già inviati vengono cancellati.

## Provare gli avvisi

```bash
node prove/pagine.mjs
```

Poi apri <http://localhost:4200>: l'elenco contiene pagine finte per phishing, falso virus, comandi da incollare, login senza HTTPS, cookie traccianti e un articolo innocuo per controllare i falsi allarmi. Le pagine usano `nip.io`, che punta al tuo computer ma, a differenza di `localhost`, viene analizzato dall'estensione: serve la connessione a Internet.

## Messa in produzione

| Destinazione | Server | Guida |
|---|---|---|
| Altervista (solo File Manager) | PHP + MySQL | [docs/altervista.md](docs/altervista.md) |
| VPS o hosting con contenitori | Node + SQLite (Docker) | [docs/deploy.md](docs/deploy.md) |

In breve, per Altervista:

```bash
npm run pacchetto:altervista -- https://nomeutente.altervista.org
```

Si caricano i file di `dist/altervista/sito/` (compresi i `.htaccess`), si controlla `app/config.php` e le tabelle si creano da sole alla prima richiesta. Servono PHP 8.1 o successivo, MySQL, HTTPS attivo e l'invio delle email abilitato.

Per il Chrome Web Store, `npm run pacchetto` produce `dist/security-board.zip`, con `APP_ORIGIN` e `API_URL` impostati su indirizzi HTTPS pubblici.

**Prima di aprire il servizio ad altri** vanno completati i punti elencati in [docs/deploy.md](docs/deploy.md#prima-di-pubblicare): titolare e contatto nell'informativa, revisione legale e licenza dell'elenco Phishing.Database.

## Configurazione

### Server Node

| Variabile | Predefinito | Significato |
|---|---|---|
| `PORT` | `3000` | porta |
| `HOST` | `127.0.0.1` | interfaccia di ascolto |
| `DB_PATH` | `security-board.db` | file SQLite |
| `APP_ORIGIN` | `http://localhost:5173` | indirizzo della web app (obbligatorio in produzione) |
| `SMTP_URL` | — | invio email (obbligatorio in produzione; senza, i messaggi compaiono nel terminale) |
| `MAIL_FROM` | `Security Board <no-reply@localhost>` | mittente |
| `WEB_DIR` | — | cartella della web app compilata, se la serve il server |
| `DIETRO_PROXY` | — | `1` se davanti c'è un solo reverse proxy |
| `APRI_LINK` | — | `1` apre da solo il link di conferma (pacchetto Windows) |
| `NODE_ENV` | — | `production` attiva i controlli e i cookie solo su HTTPS |

### Server PHP

Tutto in `app/config.php` (modello in `apps/server-php/public/app/config.esempio.php`): indirizzo del sito, dati del database, mittente delle email.

### Compilazione

| Variabile | Predefinito | Significato |
|---|---|---|
| `APP_ORIGIN` | `http://localhost:5173` | web app autorizzata a parlare con l'estensione |
| `API_URL` | `http://localhost:3000` | server a cui l'estensione invia i punteggi |
| `VITE_EXTENSION_ID` | ID di sviluppo | ID dell'estensione che la web app contatta |
| `PER_STORE` | — | `1` produce l'estensione per il Web Store (richiede HTTPS) |
| `LISTA_PROVA` | `malevolo.test` | domini considerati segnalati durante lo sviluppo |

## API del server

Solo `GET` e `POST`: alcuni hosting rifiutano gli altri metodi. Corpo e risposte in JSON; gli errori hanno la forma `{"messaggio": "..."}`.

| Metodo e rotta | Accesso | Funzione |
|---|---|---|
| `POST /api/registrazione` | libero | crea l'account e invia la conferma |
| `POST /api/verifica` | token via email | conferma l'email (link valido 24 ore) |
| `POST /api/accesso` | libero | apre la sessione (30 giorni) |
| `POST /api/uscita` | libero | chiude la sessione, se c'è |
| `GET /api/me` | sessione | utente corrente |
| `POST /api/recupero` | libero | invia il link di recupero |
| `POST /api/reimposta` | token via email | nuova password (link valido 1 ora) |
| `POST /api/sync/token` | sessione | crea il token di condivisione |
| `POST /api/sync/revoca` | sessione | disattiva la condivisione e cancella i dati inviati |
| `POST /api/sync` | `Bearer` token | l'estensione invia punti, medie settimanali e profilo progressi |
| `GET /api/classifica` | sessione | primi 20 |
| `GET /api/account/esporta` | sessione | tutti i propri dati |
| `POST /api/account/cancella` | sessione e password | elimina l'account |

## Sicurezza e privacy

**Cosa resta nel browser**, cifrato: punti, serie, badge, missioni, tempi di reazione e impronte SHA-256 dei siti segnati come sicuri. Gli indirizzi visitati non vengono salvati nello storico.

**Cosa arriva al server**: email, pseudonimo e impronta della password; con la condivisione attiva anche punti, serie, modalità, medie settimanali e un piccolo profilo progressi (missioni completate, badge, ultimo giorno attivo e penalità attiva o no) per ripristinare i progressi dopo una reinstallazione. Nessun indirizzo o contenuto di pagina.

**Protezioni del server**

- Password con argon2id (il server PHP ripiega su bcrypt se l'hosting non lo offre).
- Token e sessioni salvati solo come impronta; i link via email funzionano una volta.
- Cookie `HttpOnly` e `SameSite=Strict`; controllo dell'origine contro le richieste da altri siti.
- Limite ai tentativi di accesso e di registrazione.
- Per le email già registrate, registrazione e recupero rispondono come per le altre.

## Test

```bash
npm test                          # test unitari e di integrazione
npm run typecheck
npx playwright install chromium   # solo la prima volta
npx playwright test               # percorso completo nel browser (porte 4180-4182)
npm audit
```

- I test del server PHP (`apps/server/test/php.test.ts`) avviano un MySQL temporaneo e richiedono `php` e `mysql` (su macOS: `brew install php mysql@8.4`). Se mancano, vengono **saltati**.
- I test end-to-end ricompilano l'estensione per la porta di prova: dopo, rilancia `npm run build`.

## Problemi comuni

| Cosa succede | Cosa fare |
|---|---|
| `Could not read package.json` | Il terminale non è nella cartella del progetto |
| La web app dice «Installa l'estensione» | Carica l'estensione, apri `http://localhost:5173` e ricarica la pagina |
| Non arriva l'email di conferma | In locale è nel terminale del server; online controlla lo spam e le impostazioni di invio dell'hosting |
| Nessun avviso su una pagina già aperta | Ricarica la pagina |
| Un sito non dà più punti | Li ha già dati oggi |
| Non compaio in classifica | Servono modalità competitiva **e** condivisione attiva |
| `node:sqlite` o `argon2` non trovato | Aggiorna Node.js alla versione 26 |
| Problemi su Altervista | Vedi [docs/altervista.md](docs/altervista.md#se-qualcosa-non-va) |

## Limiti noti

- Il rilevamento del phishing usa indizi e un elenco pubblico: può sbagliare in entrambi i sensi.
- Un'estensione non può ispezionare i certificati TLS: segnala l'assenza di HTTPS, non un certificato scaduto che il browser accetta.
- I punteggi sono calcolati nel browser: il server scarta i valori implausibili, ma non può impedire a un utente di falsificare i propri.
- In classifica i giorni di fila di chi smette di usare l'estensione restano all'ultimo valore inviato.
- La cifratura locale non protegge da software malevolo già presente sul computer.
- Nei siti con suffissi come `co.uk` il confronto tra domini è approssimato.
- Il server PHP è stato provato anche su Altervista reale e sembra funzionare correttamente. Il Dockerfile è stato provato in locale con Docker il 30 dicembre 2026: immagine costruita, contenitore avviato su 127.0.0.1:3000, web app e API raggiungibili, database nel volume e pagina riaperta dopo il riavvio del contenitore. Il login dentro Docker non è stato provato perché il database era vuoto, SMTP era finto e l'accesso era HTTP locale.
- Edge e Brave sono previsti ma non ancora provati; Firefox e Safari non sono supportati in questa fase.
- La classifica e la condivisione dipendono dal server; avvisi e missioni funzionano anche senza.

## Documentazione

- [Messa in produzione su Altervista](docs/altervista.md)
- [Messa in produzione con Docker e pubblicazione sullo store](docs/deploy.md)
- [Informativa sulla privacy](docs/privacy.md) (bozza da far rivedere)
- [Progetto dell'applicazione](docs/superpowers/specs/2026-12-16-security-board-design.md)
- [Scheda per lo store](store/scheda.md) e [giustificazione dei permessi](store/permessi.md)
