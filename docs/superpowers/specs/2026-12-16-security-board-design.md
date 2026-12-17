# Security Board: documento di design

Data: 16 dicembre 2026. Rilascio previsto: 31 dicembre 2026.

Fonti: specifica dei requisiti (RF1–RF7, RNF1–RNF5), diagrammi UML, stato dell'arte, Gantt.

Legenda: **[deciso]** scelto dal committente, **[proposta]** scelta mia, correggibile.

## 1. Intento

Aiutare utenti non tecnici a sviluppare abitudini di sicurezza mentre navigano davvero, non in un ambiente simulato. Il successo si misura sul comportamento: ci si accorge prima dei rischi, si agisce più in fretta, si ignorano meno avvisi.

## 2. Obiettivi, non obiettivi, cose da evitare

**Obiettivi [deciso]:** un prodotto pubblicabile che copra RF1–RF7 e RNF1–RNF5: estensione Chrome, companion app web, server, autenticazione, materiale GDPR e pacchetto per il Chrome Web Store.

**Non obiettivi [proposta]:** Firefox e Safari, app mobile, sincronizzazione dello storico tra più dispositivi, lingue diverse dall'italiano, modelli di machine learning, analisi visiva delle pagine.

**Il prodotto fallisce se:**
- un URL o il contenuto di una pagina lascia il browser;
- gli avvisi sono così frequenti da essere ignorati;
- un utente non esperto si sente punito senza averlo scelto.

## 3. Approcci considerati

| Approccio | Vantaggi | Svantaggi | Esito |
|---|---|---|---|
| A. Web app separata, estensione, server | Rispetta RF1 e l'integrazione del Gantt 4.1 | Serve un canale protetto web app ↔ estensione | **Scelto [deciso]** |
| B. Dashboard dentro l'estensione, server per la classifica | Più semplice, i dati non escono dall'estensione | RF1 rispettato solo in parte | Scartato |
| C. Punti e storico sul server | Web app semplice | Viola RNF2 | Escluso |

## 4. Struttura

Monorepo TypeScript (strict) con npm workspaces **[proposta]**.

```
packages/core        logica di dominio pura (classi del diagramma UML)
packages/extension   Chrome Manifest V3: service worker, content script, popup
apps/web             React + Vite: companion app
apps/server          Fastify + SQLite [deciso: Node + SQLite]
```

`core` non dipende da browser né da Node: si testa da solo ed è usato dalle altre tre parti.

**Dove stanno i dati**

| Dato | Posizione |
|---|---|
| Storico eventi, punti, streak, badge, missioni, impostazioni | Estensione (locale, cifrato) |
| Email, hash della password, pseudonimo | Server |
| Punteggio, streak, medie settimanali dei KPI | Server, solo dopo consenso |
| URL e contenuto delle pagine | Mai salvati nello storico, mai inviati |

La web app legge e modifica i dati locali con `chrome.runtime.sendMessage` (`externally_connectable` limitato all'origine della web app). Ogni messaggio ha uno schema validato. Senza estensione installata, la web app spiega come installarla. Il profilo locale si lega al primo account collegato; cambiando account viene chiesto se azzerarlo.

## 5. Corrispondenza con il diagramma UML

I nomi di classi, metodi ed enumerazioni restano quelli del diagramma. Differenze **[proposta]**:

- `analizzaPagina` riceve un insieme di caratteristiche estratte dalla pagina invece dell'intero DOM come stringa (prestazioni, RNF3) e restituisce `MinacciaRilevata | null`.
- `ArchivioLocale` è un'interfaccia in `core`, implementata nell'estensione.
- I metodi che toccano archivio o rete sono asincroni.

## 6. Estensione

### 6.1 Rilevamento (RF2)

- **Trasporto (RF2.2):** pagina in HTTP (esclusi localhost e reti private). Gravità maggiore se c'è un campo password. Chrome non espone i dettagli del certificato alle estensioni: `sslValido` significa "connessione HTTPS"; i certificati non validi li blocca già il browser.
- **Cookie (RF2.1):** conteggio dei cookie di terze parti noti come traccianti (elenco incluso) e riconoscimento della scelta sul banner di consenso. "Rifiuta" o "solo necessari" vale come scelta corretta (10 punti, senza entrare nei KPI perché non c'è un avviso). Dopo "accetta tutto" con traccianti presenti compare l'avviso. Il riconoscimento dei banner è euristico e non coprirà tutti i siti.
- **Phishing (RF2.3):** punteggio su indizi: indirizzo IP al posto del dominio, caratteri ingannevoli (punycode), nome di un marchio su un dominio estraneo, password inviata a un altro dominio, testi di urgenza in italiano e inglese, link con testo diverso dalla destinazione, falsi avvisi di virus, richieste di incollare comandi. Sopra soglia è una minaccia.
- **Minacce dinamiche (RF2.4) [deciso: lista pubblica scaricata]:** scaricata periodicamente dall'estensione e confrontata in locale. Fonte: Phishing.Database (licenza MIT, circa 11 MB); la licenza delle sue fonti a monte va verificata ([issue #2315](https://github.com/Phishing-Database/Phishing.Database/issues/2315)). URLhaus è escluso: richiede una chiave personale e l'uso gratuito è solo non commerciale. Se il download fallisce si usa l'ultima copia.
- **Prestazioni (RNF3):** analisi dopo il caricamento, tempo misurato, soglia 50 ms verificata da un test.

### 6.2 Avvisi polimorfici (RF5, RNF4) [proposta]

- Riquadro isolato nella pagina (Shadow DOM).
- Almeno 4 varianti grafiche e posizioni diverse; mai la stessa due volte di fila.
- Innesco variabile: subito, al focus su un campo, all'invio di un modulo. Le minacce gravi compaiono sempre subito.
- Messaggio principale di massimo 12 parole; approfondimento facoltativo con la scheda.
- Azione corretta in un clic: passare a HTTPS o tornare indietro, cancellare i traccianti, lasciare la pagina.
- Sempre disponibili: "Ignora" e "Sito sicuro, era un falso allarme". Il falso allarme non conta nella recidiva e non dà né toglie punti.
- Stesso sito e stessa minaccia: un solo avviso per sessione (le minacce gravi ricompaiono finché non ricevono risposta).
- Per phishing e siti segnalati il falso allarme vale solo fino alla chiusura del browser: una pagina ostile potrebbe indurre quel clic. Negli altri casi è permanente, ma vale solo per quel tipo di avviso: lista nera e phishing vengono sempre controllati.

### 6.3 KPI (RF7) [proposta]

- **Latenza (MTVD):** da `t0` (avviso visibile) a `tFocus` (primo passaggio del puntatore o focus sull'avviso).
- **Velocità di azione (MDA):** da `tFocus` a `tClick`.
- **Recidiva:** scarti / (scarti + azioni corrette).
- Il tempo si ferma quando la scheda non è visibile. Un avviso lasciato senza risposta non viene contato.
- Medie settimanali con andamento nel tempo.

## 7. Gamification (RF3, RF6, RNF5) [proposta]

| Evento | Punti |
|---|---|
| Azione corretta | 10, più un bonus casuale da 0 a 5 |
| Missione completata (una sola volta per missione) | 20 |
| Scarto, solo in competitiva con penalità attive | −5 |

- Modalità predefinita: **privata**, senza classifica e senza penalità. In competitiva le penalità si possono disattivare.
- I punti non scendono sotto zero.
- Streak: giorni consecutivi con almeno un'azione corretta o una missione, così chi non incontra minacce non la perde.
- Badge: circa 6 (prima azione, 3 e 7 giorni di streak, 100 e 500 punti, tutte le missioni).
- **Indice di postura (0–100):** 50 × (1 − recidiva) + 20 × rapidità MTVD + 15 × rapidità MDA + 15 × quota di missioni completate. Rapidità = (10 − secondi) / 9, limitata tra 0 e 1. Senza avvisi registrati compare "non ancora disponibile".

## 8. Companion app (RF4)

Pagine: registrazione e accesso, dashboard della postura, missioni, classifica e badge (classifica solo in competitiva), impostazioni (modalità, consenso alla sincronizzazione, esportazione, cancellazione account), informativa privacy.

Missioni **[proposta]**: 12 moduli, 3 per ciascun tipo di minaccia, ognuno con una scheda breve e 2 o 3 domande, sbloccati in progressione.

La protezione dell'estensione funziona anche senza account; l'accesso serve per la companion app e la classifica.

## 9. Server

- **Accesso [deciso: email e password]:** password con argon2, sessione in cookie HttpOnly, verifica dell'email e recupero password via SMTP configurabile (in sviluppo il link compare nel terminale), limite ai tentativi. Lo pseudonimo è l'unico nome mostrato in classifica.
- **Sincronizzazione:** disattivata finché l'utente non la attiva. L'estensione invia ogni 24 ore solo punteggio, streak e medie settimanali, con un token dedicato e revocabile. Il server rifiuta qualsiasi campo non previsto. In classifica compare solo chi è in modalità competitiva.
- **GDPR:** consenso separato ed esplicito, esportazione e cancellazione completa, età minima 14 anni dichiarata alla registrazione.
- **Messa online:** Dockerfile e istruzioni; serve un disco persistente per SQLite.

**Limite noto:** i punteggi sono calcolati sul dispositivo, quindi un utente esperto può falsificarli. Il server applica tetti giornalieri di plausibilità.

**Limite noto:** la cifratura locale protegge dalla lettura casuale dei file, non da un malware già presente sul computer, perché la chiave vive nello stesso browser.

## 10. Verifica

- Test unitari su `core` (copertura almeno 80%).
- Test di integrazione sulle API del server.
- Test end-to-end con Playwright: estensione caricata, pagine di prova locali che imitano le minacce, percorso completo fino alla dashboard.
- Test di privacy: ciò che viene inviato non contiene URL né testo di pagina.
- Test di prestazioni sulla soglia dei 50 ms.

## 11. Consegna

Ordine: `core`, estensione, server, web app, integrazione, materiale di pubblicazione. Ogni passo lascia qualcosa di funzionante.

Materiale di pubblicazione: zip dell'estensione, testi e giustificazione dei permessi per lo store, bozza dell'informativa privacy, istruzioni di deploy.

**A carico del committente:** account sviluppatore Chrome, hosting e dominio, servizio SMTP, nome e contatto del titolare del trattamento, revisione legale dell'informativa.

**Rischio sulla data:** l'estensione chiede accesso a tutti i siti e ai cookie, cosa che può allungare la revisione dello store. Conviene inviarla entro il 24 dicembre; l'approvazione entro il 31 non è garantita.

## 12. Lasciato a chi sviluppa

Aspetto grafico, testi delle schede, pesi delle euristiche di phishing, nomi dei badge, schema esatto del database.
