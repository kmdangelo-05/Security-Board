# Security Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Estensione Chrome, companion app e server di Security Board, pronti per la pubblicazione entro il 31 dicembre 2026.

**Architecture:** Monorepo npm workspaces. `core` contiene le classi del diagramma UML senza dipendenze da browser o Node; l'estensione è la fonte di verità dei dati locali; la web app li legge tramite `externally_connectable`; il server gestisce solo account, classifica e metriche aggregate.

**Tech Stack:** Node 26 (`node:sqlite`, `crypto.argon2`), TypeScript 7.0.2 strict, Vitest 5.1.2, zod 4.6.7, esbuild 0.28.2 (estensione), React 19.3.1 + Vite 8.4.4 (web), Fastify 5.12.10 + nodemailer 10.6.7 (server), Playwright 1.66.0.

**Spec:** `docs/superpowers/specs/2026-12-16-security-board-design.md`

## Global Constraints

- Nessun URL, hostname in chiaro o testo di pagina nello storico, in `chrome.storage.local`/IndexedDB o in richieste di rete.
- Nomi di classi, metodi ed enumerazioni del diagramma UML; identificatori di dominio in italiano.
- Interfaccia solo in italiano. Messaggio di un avviso: massimo 12 parole. Azione corretta in 1 clic.
- Modalità predefinita `PRIVATA`: niente classifica, niente penalità.
- Analisi di pagina: massimo 50 ms.
- Target: Chrome/Chromium, Manifest V3. Nessuna dipendenza nativa.
- Copertura di `packages/core` almeno 80%.
- TDD; un commit locale per task, nessun push.

## Review Focus

1. Modulo password inserito dopo il caricamento (SPA): l'avviso deve comparire lo stesso. (Task 7)
2. Reazioni quasi simultanee da due schede: nessun punto né evento perso. (Task 6)
3. Service worker sospeso tra avviso e clic: la reazione viene registrata. (Task 7)
4. Accesso legittimo con un solo indizio (es. SSO che invia la password a un altro dominio): nessun allarme phishing. (Task 2)
5. Streak a cavallo di mezzanotte e del cambio d'ora: contano i giorni di calendario locali. (Task 3)

## Struttura dei file

```
package.json, tsconfig.base.json, vitest.config.ts, .gitignore
packages/core/src/
  tipi.ts  utente.ts  analizzatore.ts  gamification.ts  telemetria.ts  dashboard.ts
  polimorfico.ts  microlearning.ts  moduli.ts  reazione.ts  archivio.ts  protocollo.ts  index.ts
packages/extension/
  manifest.json  build.ts
  src/sw/ {main,archivio-locale,avvisi,cookie,lista-minacce,bridge,sync}.ts
  src/content/ {main,estrai,overlay,consenso}.ts
  src/popup/ {popup.html,popup.ts}
  src/dati/traccianti.ts
apps/server/src/ {app,main,db,auth,mail,sync,account}.ts
apps/web/src/ {main.tsx,App.tsx,api.ts,bridge.ts} pagine/*.tsx
e2e/ {fixtures/*.html, server-fixture.ts, *.spec.ts}
store/ {scheda.md, permessi.md}  docs/{privacy,deploy}.md  Dockerfile  README.md
```

---

### Task 1: Scheletro del progetto e tipi base

**Files:** Create: file radice, `packages/core/{package.json,tsconfig.json}`, `src/{tipi,utente,index}.ts`; Test: `packages/core/test/tipi.test.ts`

**Interfaces — Produces:**
```ts
enum TipoMinaccia { ASSENZA_HTTPS, COOKIE_TRACCIAMENTO, PHISHING_DOM, MINACCIA_DINAMICA }  // valori stringa = nome
enum EsitoReazione { AZIONE_CORRETTIVA, SCARTO_IGNORA }
enum ModalitaEsperienza { COMPETITIVA, PRIVATA }
type Gravita = 1 | 2 | 3
class MinacciaRilevata { constructor(tipo: TipoMinaccia, gravita: Gravita, timestamp?: number); readonly idMinaccia: string; getTipo(): TipoMinaccia }
class Utente { constructor(id: string, pseudonimo: string, verifica: (token: string) => Promise<boolean>); modalita: ModalitaEsperienza; autentica(token: string): Promise<boolean>; impostaModalita(m: ModalitaEsperienza): void }
```

- [ ] **Step 1:** `git init`, `.gitignore` (`node_modules dist coverage *.db .env .DS_Store`), workspaces, `tsconfig.base.json` strict. Script radice: `test` (`vitest run`), `typecheck` (`tsc -b`), `build`.
- [ ] **Step 2: Test**
```ts
test('minaccia e utente', () => {
  const m = new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3, 0);
  expect(m.getTipo()).toBe('PHISHING_DOM');
  expect(m.idMinaccia).not.toBe(new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3, 0).idMinaccia);
  expect(new Utente('u1', 'volpe', async () => true).modalita).toBe(ModalitaEsperienza.PRIVATA);
});
```
- [ ] **Step 3:** `npx vitest run` → FAIL. Implementare. → PASS; `npm run typecheck` senza errori.
- [ ] **Step 4:** Commit `chore: scheletro monorepo e tipi core`

### Task 2: AnalizzatoreEuristico (RF2.2–2.4, RNF3)

**Files:** Create: `core/src/analizzatore.ts`; Test: `core/test/analizzatore.test.ts`

**Interfaces — Produces:**
```ts
interface CaratteristichePagina {
  hostname: string; haCampoPassword: boolean; hostAzioniPassword: string[];
  testoVisibile: string;               // max 20000 caratteri
  link: { testo: string; host: string }[];  // max 200
}
class AnalizzatoreEuristico {
  readonly sogliaLatenzaMs = 50;
  analizzaPagina(c: CaratteristichePagina, sslValido: boolean, cookieTraccianti: number, inListaNera?: boolean): MinacciaRilevata | null;
  verificaSSL(sslValido: boolean): boolean;
  rilevaPhishing(c: CaratteristichePagina): number;   // 0..1, soglia 0.5
}
function isHostLocale(hostname: string): boolean   // localhost, *.local, 127/8, 10/8, 172.16/12, 192.168/16
```
Pesi (somma, limitata a 1): IP pubblico 0.3; punycode `xn--` 0.3; marchio noto fuori dal suo dominio 0.35; password verso altro dominio 0.3; urgenza (IT/EN) 0.2; link che mostra un dominio e porta a un altro 0.2; falso avviso virus 0.5; richiesta di incollare comandi (Win+R, terminale, PowerShell) 0.6.

Priorità: lista nera (gravità 3) > phishing (3) > no HTTPS (2 con password, 1 senza) > cookie (1, se `cookieTraccianti > 0`).

- [ ] **Step 1: Test** (`pagina(p)` costruisce caratteristiche neutre con override)
```ts
expect(a.analizzaPagina(pagina({}), true, 0)).toBeNull();
expect(a.analizzaPagina(pagina({hostname:'esempio.it'}), false, 0)).toMatchObject({tipo:'ASSENZA_HTTPS', gravita:1});
expect(a.analizzaPagina(pagina({hostname:'192.168.1.1'}), false, 0)).toBeNull();
expect(a.analizzaPagina(pagina({}), true, 3)!.tipo).toBe('COOKIE_TRACCIAMENTO');
expect(a.analizzaPagina(pagina({}), false, 3, true)!.tipo).toBe('MINACCIA_DINAMICA');
expect(a.analizzaPagina(pagina({hostname:'paypal.accesso-sicuro.xyz', haCampoPassword:true,
  testoVisibile:'Il tuo account sarà sospeso entro 24 ore'}), true, 0)!.tipo).toBe('PHISHING_DOM');
// Review Focus 4: un solo indizio non basta
expect(a.analizzaPagina(pagina({hostname:'accedi.azienda.it', haCampoPassword:true,
  hostAzioniPassword:['login.microsoftonline.com']}), true, 0)).toBeNull();
expect(a.analizzaPagina(pagina({hostname:'www.paypal.com', haCampoPassword:true}), true, 0)).toBeNull();
expect(a.rilevaPhishing(pagina({testoVisibile:'Premi Win+R e incolla il comando per verificare'}))).toBeGreaterThanOrEqual(0.5);
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(core): analizzatore euristico`

### Task 3: Gamification e badge (RF3, RF6, RNF5)

**Files:** Create: `core/src/gamification.ts`; Test: `core/test/gamification.test.ts`

**Interfaces — Produces:**
```ts
interface StatoProfilo { puntiTotali: number; streakGiorni: number; ultimoGiornoAttivo: string | null; penalitaAttive: boolean; badge: string[]; missioniCompletate: string[] }
function statoProfiloIniziale(): StatoProfilo   // tutto 0/vuoto, penalitaAttive false
function giornoLocale(d: Date): string          // 'YYYY-MM-DD' con getFullYear/getMonth/getDate
class Badge { readonly codice: string; nome: string; descrizione: string; isSbloccato(punti: number, streak: number, missioni?: number): boolean }
class ProfiloGamification {
  constructor(stato: StatoProfilo, casuale?: () => number);
  readonly stato: StatoProfilo;
  elaboraEsito(esito: EsitoReazione, mod: ModalitaEsperienza, data?: Date): number;  // delta applicato
  premiaSceltaCorretta(data?: Date): number;                 // 10
  completaMissione(idModulo: string, data?: Date): number;   // 20 la prima volta, poi 0
  aggiornaStreak(data: Date): void;
  streakCorrente(oggi: Date): number;                        // 0 se saltato un giorno
  verificaBadge(): Badge[];                                  // tutti gli sbloccati; restano acquisiti
}
```
Azione corretta: 10 + `Math.floor(casuale()*6)`. Badge: `PRIMA_AZIONE` (punti>0), `STREAK_3`, `STREAK_7`, `PUNTI_100`, `PUNTI_500`, `TUTTE_MISSIONI` (12).

- [ ] **Step 1: Test**
```ts
const p = new ProfiloGamification(statoProfiloIniziale(), () => 0.99);
expect(p.elaboraEsito(AZIONE, PRIVATA, new Date(2026,11,16))).toBe(15);
expect(p.elaboraEsito(SCARTO, PRIVATA)).toBe(0);
expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(0);      // penalità non attive
p.stato.penalitaAttive = true;
expect(p.elaboraEsito(SCARTO, PRIVATA)).toBe(0);
expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(-5);
p.stato.puntiTotali = 3; expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(-3);
expect(p.completaMissione('https-1')).toBe(20); expect(p.completaMissione('https-1')).toBe(0);

// Review Focus 5
const s = new ProfiloGamification(statoProfiloIniziale());
s.aggiornaStreak(new Date(2026,9,24,23,59)); s.aggiornaStreak(new Date(2026,9,25,0,1));
s.aggiornaStreak(new Date(2026,9,25,23,0));  s.aggiornaStreak(new Date(2026,9,26,1,0));  // cambio d'ora il 25/10
expect(s.stato.streakGiorni).toBe(3);
expect(s.streakCorrente(new Date(2026,9,28))).toBe(0);
```
Lo scarto non aggiorna la streak.
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(core): gamification e badge`

### Task 4: Telemetria KPI e indice di postura (RF7)

**Files:** Create: `core/src/{telemetria,dashboard}.ts`; Test: `core/test/telemetria.test.ts`

**Interfaces — Produces:**
```ts
class PacchettoKPI { latenzaMTVD: number; durataMDA: number; esito: EsitoReazione; timestampAggregato: string /* giornoLocale */; isAnonimizzato(): boolean }
interface Riepilogo { mtvdMedioSec: number|null; mdaMedioSec: number|null; tassoRecidiva: number|null; n: number }
class TelemetriaKPI {
  calcolaKPI(t0: number, tFocus: number, tClick: number, esito: EsitoReazione, data?: Date): PacchettoKPI; // ms in, secondi out, mai negativi
  riepilogo(eventi: PacchettoKPI[]): Riepilogo;                 // MDA solo sulle azioni correttive
  settimanale(eventi: PacchettoKPI[]): (Riepilogo & { settimana: string })[];  // ISO '2026-W51', ordinate
}
class Cronometro { constructor(orologio: () => number); ora(): number; pausa(): void; riprendi(): void }  // ora() = ms di sola visibilità
class DashboardPostura { calcolaPostura(k: Riepilogo, quotaMissioni: number): number | null }
```
Differenza dal diagramma: `calcolaPostura` riceve il `Riepilogo`, non un singolo pacchetto. `inviaMetriche` è nel Task 14, `getClassifica` è la rotta del Task 12.

Formula: `50*(1-recidiva) + 20*r(mtvd) + 15*r(mda) + 15*quota`, `r(s)=clamp((10-s)/9,0,1)`, `r(null)=0`, arrotondata; `null` se `n === 0`.

- [ ] **Step 1: Test**
```ts
expect(t.calcolaKPI(1000, 3000, 3500, AZIONE)).toMatchObject({latenzaMTVD:2, durataMDA:0.5});
const k = t.riepilogo([pkg(2,1,AZIONE), pkg(4,9,SCARTO)]);
expect(k).toEqual({mtvdMedioSec:3, mdaMedioSec:1, tassoRecidiva:0.5, n:2});
expect(d.calcolaPostura({mtvdMedioSec:1,mdaMedioSec:1,tassoRecidiva:0,n:1}, 1)).toBe(100);
expect(d.calcolaPostura({mtvdMedioSec:10,mdaMedioSec:null,tassoRecidiva:1,n:1}, 0)).toBe(0);
expect(d.calcolaPostura(t.riepilogo([]), 1)).toBeNull();
expect(t.settimanale([pkgIn('2027-01-01')])[0].settimana).toBe('2026-W53');
// Cronometro con orologio finto: 100 ms visibili, 5000 in pausa, 50 visibili => ora() === 150
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(core): telemetria KPI e postura`

### Task 5: Motore polimorfico, micro-learning e flusso di reazione (RF4, RF5, RNF4)

**Files:** Create: `core/src/{polimorfico,microlearning,moduli,archivio,reazione}.ts`; Test: `core/test/{polimorfico,reazione}.test.ts`

**Interfaces — Produces:**
```ts
type Variante = 'banner-alto'|'scheda-angolo'|'centro-modale'|'barra-laterale'
type Innesco = 'IMMEDIATO'|'FOCUS_CAMPO'|'INVIO_MODULO'
interface AlertContestuale { readonly idAlert: string; minaccia: MinacciaRilevata; varianteGrafica: Variante; innesco: Innesco; messaggio: string; etichettaAzione: string; testoScheda: string; idModulo: string }
class MotorePolimorfico {
  constructor(casuale?: () => number);
  selezionaVariante(storico: string[]): Variante;            // mai l'ultima
  gestisciMinaccia(m: MinacciaRilevata, ctx: { storico: string[]; haModulo: boolean }): AlertContestuale;  // IMMEDIATO se gravità 3 o !haModulo
}
class ModuloMicroLearning { readonly idModulo: string; titolo: string; categoria: TipoMinaccia; puntiBonus: 20; scheda: string; domande: {testo:string; opzioni:string[]; corretta:number}[]; getScheda(tipo: TipoMinaccia): string; valutaQuiz(risposte: number[]): boolean }
const MODULI: ModuloMicroLearning[]   // 12: id 'https-1..3','cookie-1..3','phishing-1..3','dinamica-1..3'; sblocco in ordine per categoria
function moduloSbloccato(id: string, completati: string[]): boolean

interface StatoLocale extends StatoProfilo {
  versione: 1; modalita: ModalitaEsperienza; eventi: PacchettoKPI[]; storicoTemplate: string[];
  sitiFidati: string[] /* SHA-256 dell'hostname */; utenteCollegato: string|null;
  sync: { attiva: boolean; token: string|null; ultimoInvio: string|null };
}
function statoIniziale(): StatoLocale
interface ArchivioLocale {
  readonly cifrato: true;
  leggiStato(): Promise<StatoLocale>;
  aggiornaStato<T>(f: (s: StatoLocale) => T): Promise<T>;    // serializzato
  getStoricoTemplate(): Promise<string[]>;
  salvaEventoSenzaURL(pkg: PacchettoKPI): Promise<void>;
}
function elaboraReazione(archivio: ArchivioLocale, esito: EsitoReazione, t0: number, tFocus: number, tClick: number, data?: Date): Promise<{ pkg: PacchettoKPI; deltaPunti: number }>
```
Differenza dal diagramma: `AlertContestuale` viaggia in messaggi, quindi è un'interfaccia; `registraReazione` diventa `elaboraReazione` e `mostraFeedback` sta nell'overlay (Task 7).

Testi obbligatori (messaggio / azione):
- HTTPS: «Connessione non cifrata: chi è in rete può leggerti.» / «Passa a HTTPS»
- Cookie: «Questo sito può seguirti. Vuoi cancellare i traccianti?» / «Cancella traccianti»
- Phishing: «Possibile truffa: non inserire dati in questa pagina.» / «Lascia la pagina»
- Dinamica: «Sito segnalato come pericoloso. Lascialo subito.» / «Lascia la pagina»

- [ ] **Step 1: Test**
```ts
for (let i=0;i<50;i++) expect(m.selezionaVariante(['banner-alto'])).not.toBe('banner-alto');
for (const tipo of Object.values(TipoMinaccia)) {
  const a = m.gestisciMinaccia(new MinacciaRilevata(tipo,3), {storico:[], haModulo:true});
  expect(a.messaggio.split(/\s+/).length).toBeLessThanOrEqual(12);
  expect(a.innesco).toBe('IMMEDIATO');
  expect(MODULI.filter(x=>x.categoria===tipo)).toHaveLength(3);
}
expect(moduloSbloccato('https-2', [])).toBe(false);
const r = await elaboraReazione(archivioInMemoria, AZIONE, 0, 1000, 2000);
expect(r.deltaPunti).toBeGreaterThanOrEqual(10);
expect((await archivioInMemoria.leggiStato()).eventi).toHaveLength(1);
```
- [ ] **Step 2:** → FAIL. Implementare, scrivendo schede (max 80 parole) e 2–3 domande per modulo. → PASS; `npx vitest run --coverage` core ≥ 80%.
- [ ] **Step 3:** Commit `feat(core): avvisi polimorfici, moduli e flusso di reazione`

### Task 6: Scheletro estensione e archivio cifrato (RNF1, RNF2)

**Files:** Create: `extension/{manifest.json,build.ts}`, `src/sw/{main,archivio-locale}.ts`; Test: `extension/test/archivio.test.ts`

**Interfaces — Produces:** `class ArchivioLocaleChrome implements ArchivioLocale { constructor(storage: AreaStorage, chiave: () => Promise<CryptoKey>) }`, `interface AreaStorage { get(k:string):Promise<unknown>; set(k:string,v:unknown):Promise<void> }`, `function chiaveLocale(): Promise<CryptoKey>` (AES-GCM 256 non estraibile, in IndexedDB).

Manifest: permessi `storage, cookies, alarms, unlimitedStorage`; `host_permissions: ["<all_urls>"]`; content script `document_idle`, solo frame principale; CSP predefinita MV3. `build.ts` (esbuild) legge `APP_ORIGIN` (default `http://localhost:5173`) e `API_URL` (default `http://localhost:3000`) e scrive `dist/`.

- [ ] **Step 1: Test**
```ts
await a.salvaEventoSenzaURL(pkg);
expect(JSON.stringify([...mappa.values()])).not.toContain('AZIONE_CORRETTIVA');   // cifrato
expect((await a.leggiStato()).eventi).toHaveLength(1);
// Review Focus 2
await Promise.all(Array.from({length:20}, () => a.aggiornaStato(s => { s.puntiTotali += 1; })));
expect((await a.leggiStato()).puntiTotali).toBe(20);
// dati illeggibili o chiave persa: si riparte da statoIniziale() senza eccezioni
```
- [ ] **Step 2:** → FAIL, implementare (IV nuovo a ogni scrittura, coda di promesse), → PASS. `npm run build -w extension` produce `dist/manifest.json`.
- [ ] **Step 3:** Commit `feat(ext): archivio locale cifrato`

### Task 7: Rilevamento in pagina e avvisi (RF2, RF5, RNF3, RNF4)

**Files:** Create: `src/content/{main,estrai,overlay}.ts`, `src/sw/avvisi.ts`; Test: `extension/test/{estrai,overlay,avvisi}.test.ts` (jsdom)

**Interfaces — Produces:**
```ts
function estraiCaratteristiche(doc: Document, loc: { hostname: string }): CaratteristichePagina
function mostraAvviso(doc: Document, a: AlertContestuale, on: (r: RispostaAvviso) => void, orologio: () => number): () => void   // chiude
type RispostaAvviso = { scelta: 'AZIONE'|'IGNORA'|'FALSO_ALLARME'; tFocus: number; tClick: number }
// messaggi content -> SW
type MsgPagina = { tipo:'ANALIZZA'; c: CaratteristichePagina; ssl: boolean } | { tipo:'REAZIONE'; idAlert: string; r: RispostaAvviso; t0: number }
function gestisciMessaggioPagina(msg: MsgPagina, mittente: { tabId:number; url:string }, dip: Dipendenze): Promise<AlertContestuale|null|{deltaPunti:number}>
```
Regole: un avviso per (hostname, tipo) a sessione; hostname fidati ignorati; avvisi in sospeso e già mostrati in `chrome.storage.session`. Azione: HTTPS → naviga a `https://` se risponde, altrimenti indietro; phishing/dinamica → indietro o nuova scheda vuota. `FALSO_ALLARME` aggiunge l'hash a `sitiFidati`, niente evento né punti. Overlay in Shadow DOM chiuso, testi via `textContent`, usabile da tastiera; dopo l'azione mostra i punti; link «Scopri di più» apre `testoScheda`.

- [ ] **Step 1: Test**
```ts
// estrazione: 5000 link => c.link.length === 200, durata < 50 ms; il testo dentro <script> è escluso
// overlay: clic sul pulsante principale senza hover => tFocus === tClick
// overlay: un <img onerror> nel testo non crea elementi
// avvisi: seconda ANALIZZA stesso host e tipo => null
// avvisi (Review Focus 3): REAZIONE gestita da una nuova istanza con la sola storage.session => evento salvato
// avvisi: FALSO_ALLARME => eventi invariati, ANALIZZA successiva => null
// main (Review Focus 1): campo password aggiunto dopo il load => seconda ANALIZZA con haCampoPassword true (MutationObserver, una volta sola)
```
Ogni riga diventa un `test` con quelle asserzioni.
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(ext): rilevamento e avvisi in pagina`

### Task 8: Cookie e consenso (RF2.1)

**Files:** Create: `src/content/consenso.ts`, `src/sw/cookie.ts`, `src/dati/traccianti.ts`; Modify: `content/main.ts`, `sw/avvisi.ts`; Test: `extension/test/cookie.test.ts`

**Interfaces — Produces:**
```ts
type SceltaConsenso = 'ACCETTA_TUTTO'|'RIFIUTA'|'SOLO_NECESSARI'
function classificaPulsante(testo: string): SceltaConsenso | null
function osservaConsenso(doc: Document, su: (s: SceltaConsenso) => void): void   // solo dentro contenitori che citano i cookie
function contaTraccianti(cookie: {domain:string}[]): number
function cancellaTraccianti(api: ApiCookie, urlPagina: string): Promise<number>
```
`cookieTraccianti` passato all'analizzatore è > 0 solo dopo `ACCETTA_TUTTO`. `RIFIUTA`/`SOLO_NECESSARI` → `premiaSceltaCorretta`, una volta per host a sessione. `traccianti.ts`: circa 60 domini pubblicitari/analitici noti, compilati a mano.

- [ ] **Step 1: Test**
```ts
expect(classificaPulsante('Accetta tutti')).toBe('ACCETTA_TUTTO');
expect(classificaPulsante('Rifiuta')).toBe('RIFIUTA');
expect(classificaPulsante('Solo necessari')).toBe('SOLO_NECESSARI');
expect(classificaPulsante('Accetta il regalo')).toBeNull();
expect(contaTraccianti([{domain:'.doubleclick.net'},{domain:'esempio.it'},{domain:'nondoubleclick.net'}])).toBe(1);
// un pulsante «Accetta» in un form senza menzione dei cookie non genera scelte
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(ext): consenso cookie e traccianti`

### Task 9: Lista minacce dinamiche (RF2.4)

**Files:** Create: `src/sw/lista-minacce.ts`; Modify: `sw/main.ts`; Test: `extension/test/lista.test.ts`

**Interfaces — Produces:** `class ListaMinacce { constructor(deposito: AreaStorage, scarica: typeof fetch); aggiorna(): Promise<boolean>; contiene(hostname: string): Promise<boolean> }`

Fonte: `https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt` (MIT, circa 11 MB). 1024 bucket in IndexedDB (FNV-1a 32 bit), alarm ogni 12 ore. Confronto su hostname esatto, con e senza `www.`. Il download non contiene dati dell'utente. In sviluppo, `LISTA_PROVA` aggiunge `malevolo.test`.

- [ ] **Step 1: Test**
```ts
expect(await l.aggiorna()).toBe(true);                    // 2000 righe finte
expect(await l.contiene('www.cattivo0.test')).toBe(true);
expect(await l.contiene('buono.test')).toBe(false);
// HTTP 500, rete assente o file con meno di 1000 righe => false, lista precedente intatta
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(ext): lista minacce dinamiche`

### Task 10: Protocollo, ponte con la web app e popup (RF1)

**Files:** Create: `core/src/protocollo.ts`, `src/sw/bridge.ts`, `src/popup/*`; Modify: `manifest.json`; Test: `extension/test/bridge.test.ts`

**Interfaces — Produces:** schema zod stretto `RichiestaBridge`, unione su `tipo`:
`PING`, `GET_RIEPILOGO`, `GET_MISSIONI`, `COMPLETA_MISSIONE{idModulo,risposte:number[]}`, `IMPOSTA_MODALITA{modalita,penalitaAttive}`, `COLLEGA_ACCOUNT{idUtente,azzera:boolean}`, `ATTIVA_SYNC{token}`, `DISATTIVA_SYNC`, `ESPORTA`.
Risposta: `{ok:true,dati} | {ok:false,errore:'SCHEMA'|'ORIGINE'|'ACCOUNT_DIVERSO'|'MISSIONE_BLOCCATA'|'QUIZ_ERRATO'}`.
`interface DatiRiepilogo { punti; streak; badge: string[]; modalita; penalitaAttive; postura: number|null; kpi: Riepilogo; settimane; missioniCompletate: string[]; syncAttiva: boolean }`
`function gestisciBridge(richiesta: unknown, origine: string, dip): Promise<Risposta>`

`externally_connectable.matches` deriva da `APP_ORIGIN`; il listener confronta anche `sender.origin` per intero. ID di sviluppo fissato con `key` nel manifest (rimossa dallo zip per lo store). Il popup mostra punti, streak, postura e link alla web app, senza account.

- [ ] **Step 1: Test**
```ts
expect(await g({tipo:'PING'}, 'https://cattivo.example')).toEqual({ok:false,errore:'ORIGINE'});
expect(await g({tipo:'PING', extra:1}, APP)).toEqual({ok:false,errore:'SCHEMA'});
expect(await g({tipo:'COMPLETA_MISSIONE',idModulo:'https-2',risposte:[0]}, APP)).toMatchObject({errore:'MISSIONE_BLOCCATA'});
// COLLEGA_ACCOUNT u1 poi u2 con azzera:false => ACCOUNT_DIVERSO; con azzera:true => punti 0
// ESPORTA non contiene sync.token né sitiFidati
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(ext): ponte con la web app e popup`

### Task 11: Server, database e autenticazione

**Files:** Create: `apps/server/src/{app,main,db,auth,mail}.ts`; Test: `apps/server/test/auth.test.ts`

**Interfaces — Produces:** `function creaApp(dip: { db: DatabaseSync; mail: Mailer; ora?: () => Date }): Promise<FastifyInstance>`; `interface Mailer { invia(a: string, oggetto: string, testo: string): Promise<void> }`; `function richiediSessione(req): Promise<{ id:string; email:string; pseudonimo:string }>` (401).

Rotte: `POST /api/registrazione {email,password,pseudonimo,etaMinima:true}` 201; `/api/verifica {token}`; `/api/accesso`; `/api/uscita`; `GET /api/me`; `POST /api/recupero {email}` sempre 202; `/api/reimposta {token,password}`.

Regole: password 10–128; pseudonimo `^[A-Za-z0-9_]{3,20}$` unico; argon2id (64 MiB, 3 passate) con `timingSafeEqual`; sessioni 30 giorni, cookie `HttpOnly; SameSite=Strict` (`Secure` in produzione); token salvati come SHA-256, monouso, 1 ora per il recupero; 10 richieste/minuto sulle rotte di accesso; controllo `Origin` sulle richieste che modificano. SMTP da env; senza, il link va in console. Plugin: `@fastify/cookie`, `@fastify/rate-limit`, `@fastify/static`.

- [ ] **Step 1: Test** (con `app.inject` e mailer finto)
```ts
// registrazione 201; senza etaMinima 400; email già usata 201 identico (avviso via mail, nessuna enumerazione)
// accesso prima della verifica 403; dopo 200 con cookie HttpOnly
// password errata e email inesistente: stesso 401 e stesso corpo
// recupero + reimposta: vecchie sessioni invalidate, token riusato 400
// undicesimo accesso in un minuto 429
// nel DB la password non compare in chiaro
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(server): account e sessioni`

### Task 12: Sincronizzazione, classifica, GDPR

**Files:** Create: `server/src/{sync,account}.ts`; Modify: `core/src/protocollo.ts`; Test: `server/test/sync.test.ts`

**Interfaces — Produces:** schema stretto `SyncPayload = { punti:int>=0; streak:int>=0; competitiva:boolean; settimane: {settimana:/^\d{4}-W\d{2}$/; mtvdMedioSec:number|null; mdaMedioSec:number|null; tassoRecidiva:number|null /*0..1*/; n:int}[] /*max 12*/ }`
Rotte: `POST /api/sync/token` `{token}`; `DELETE /api/sync/token` (revoca e cancella le metriche); `PUT /api/sync` (Bearer) 204; `GET /api/classifica` primi 20 `{pseudonimo,punti,streak}`; `GET /api/account/esporta`; `DELETE /api/account {password}`.

Plausibilità: primo invio fino a 10000 punti, poi aumento massimo 500 per giorno trascorso (minimo 1), altrimenti 422.

- [ ] **Step 1: Test**
```ts
expect((await put({...ok, url:'https://x.it'})).statusCode).toBe(400);
expect((await put({...ok, punti:100})).statusCode).toBe(204);
expect((await put({...ok, punti:5000})).statusCode).toBe(422);
// competitiva:false => assente dalla classifica; token revocato => 401
// DELETE account => zero righe per l'utente in ogni tabella
// esporta non contiene hash né token
```
- [ ] **Step 2:** → FAIL, implementare, → PASS.
- [ ] **Step 3:** Commit `feat(server): sincronizzazione, classifica, esportazione`

### Task 13: Web app, accesso e ponte

**Files:** Create: `apps/web/{index.html,vite.config.ts}`, `src/{main.tsx,App.tsx,api.ts,bridge.ts}`, `src/pagine/{Accesso,Registrazione,Verifica,Recupero,Reimposta}.tsx`; Test: `apps/web/test/accesso.test.tsx`

**Interfaces — Produces:** `api` (una funzione per rotta, errori come `ErroreApi{stato,messaggio}`); `function chiediEstensione(r: RichiestaBridge): Promise<Risposta | { ok:false; errore:'ASSENTE' }>` (ID da `VITE_EXTENSION_ID`, timeout 3 s).

Proxy Vite `/api` → 3000; in produzione il server serve `dist/`. Aggiunte: `react-router`, `@testing-library/react`.

- [ ] **Step 1: Test**
```ts
// registrazione senza casella «ho almeno 14 anni»: nessuna chiamata, messaggio visibile
// senza chrome.runtime => ASSENTE e schermata «Installa l'estensione»
// pagina protetta senza sessione => reindirizza all'accesso
```
- [ ] **Step 2:** → FAIL, implementare, → PASS. Commit `feat(web): accesso`

### Task 14: Web app, dashboard e sincronizzazione (RF3, RF4, RF6, RF7)

**Files:** Create: `web/src/pagine/{Dashboard,Missioni,Classifica,Impostazioni,Privacy}.tsx`, `extension/src/sw/sync.ts`; Test: `web/test/pagine.test.tsx`, `extension/test/sync.test.ts`

**Interfaces — Consumes:** `DatiRiepilogo`, `api`, `chiediEstensione`, `SyncPayload`. **Produces:** `function componiPayload(s: StatoLocale, oggi: Date): SyncPayload`; `function inviaMetriche(archivio: ArchivioLocale, fetchImpl: typeof fetch): Promise<number>` (stato HTTP; 0 se disattivata o offline).

Dashboard: indice di postura, andamento settimanale dei tre KPI con tabella accessibile, punti, streak, badge. Classifica solo in competitiva. Impostazioni: modalità, penalità, consenso alla sincronizzazione (casella non preselezionata), esporta, cancella account. Alarm di sync ogni 24 ore. In modalità privata niente conti alla rovescia né colori punitivi. Prima dei grafici caricare la skill `dataviz`, e `frontend-design` per l'aspetto.

- [ ] **Step 1: Test**
```ts
// postura null => «non ancora disponibile»
// PRIVATA => nessun link «Classifica»
// quiz errato => messaggio incoraggiante, nessun punto
expect(await inviaMetriche(archivioSenzaConsenso, fetchSpia)).toBe(0); expect(fetchSpia).not.toHaveBeenCalled();
expect(SyncPayload.safeParse(componiPayload(stato, oggi)).success).toBe(true);
// 401 => sync disattivata; offline => ritenta al prossimo alarm senza perdere dati
```
- [ ] **Step 2:** → FAIL, implementare, → PASS. Commit `feat(web): dashboard, missioni, classifica, impostazioni`

### Task 15: Test end-to-end, privacy e prestazioni

**Files:** Create: `playwright.config.ts`, `e2e/{fixtures/*,server-fixture.ts,minacce.spec.ts,percorso.spec.ts,privacy.spec.ts}`

Chromium con l'estensione caricata; domini `*.test` risolti a 127.0.0.1 con `--host-resolver-rules`.

- [ ] **Step 1:** `minacce.spec`: per ciascuno dei 4 tipi, pagina di prova → compare l'avviso → clic sull'azione → feedback punti. Pagina pulita → nessun avviso.
- [ ] **Step 2:** `percorso.spec`: avviso → registrazione → verifica → accesso → dashboard con 1 evento → missione → consenso → sync → classifica dopo passaggio in competitiva.
- [ ] **Step 3:** `privacy.spec`: registrare ogni richiesta in uscita; nessun corpo o URL verso il server contiene `.test` o testo delle pagine di prova.
- [ ] **Step 4:** prestazioni: su pagina con 5000 elementi la misura `performance.measure('sb-analisi')` è < 50 ms.
- [ ] **Step 5:** `npx playwright test` → tutto PASS. Commit `test: percorsi end-to-end`

### Task 16: Materiale di pubblicazione

**Files:** Create: `Dockerfile`, `README.md`, `docs/{privacy,deploy}.md`, `store/{scheda,permessi}.md`, icone 16/48/128, script `npm run pacchetto`

- [ ] **Step 1:** `npm run pacchetto` (con `APP_ORIGIN`, `API_URL` https obbligatori) produce `dist/security-board.zip`; fallisce se sono localhost, se c'è `key` o `LISTA_PROVA`.
- [ ] **Step 2:** `docs/privacy.md`: dati trattati, base giuridica, conservazione, diritti, fonte della lista; segnaposto visibili per titolare e contatto; dichiarata bozza da far rivedere.
- [ ] **Step 3:** `store/permessi.md`: giustificazione di `cookies`, `storage`, `alarms`, `unlimitedStorage`, `<all_urls>`.
- [ ] **Step 4:** `Dockerfile` con volume per SQLite (non verificabile qui: Docker non è installato) e README con installazione, demo e limiti noti della spec.
- [ ] **Step 5:** `npm test && npm run typecheck && npx playwright test && npm audit` → esiti riportati. Commit `docs: materiale di pubblicazione`

## Verifiche a carico del committente

Licenza delle fonti a monte di Phishing.Database (issue #2315), revisione legale dell'informativa, account Chrome, hosting, SMTP, prova del Dockerfile.
