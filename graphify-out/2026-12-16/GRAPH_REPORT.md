# Graph Report - app_securityBoard  (2026-12-16)

## Corpus Check
- 88 files · ~26,897 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 4)

## Summary
- 731 nodes · 1407 edges · 42 communities (35 shown, 7 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 83 edges (avg confidence: 0.87)
- Token cost: 210,481 input · 0 output

## Graph Freshness
- Built from commit: `7a27d167`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ProfiloGamification
- Architettura dei componenti
- avvisi.ts
- ArchivioLocaleChrome
- Dipendenze di sviluppo
- Ricerca sull'alert fatigue
- analizzatore.test.ts
- Configurazione TypeScript
- Avvisi contestuali polimorfici
- Esperienza adattiva e gamification
- Milestone e Gantt
- Package estensione
- Modelli comportamentali in letteratura
- Package core
- Casi d'uso utente
- KPI comportamentali
- Metriche e backend
- Privacy-by-design
- Gantt e pianificazione
- Regole graphify
- auth.ts
- App.tsx
- web/package.json
- protocollo.ts
- telemetria.ts
- TipoMinaccia
- sw/bridge.ts
- ModalitaEsperienza
- archivio-locale.ts
- ArchivioLocale
- src/index.ts
- Warning Fatigue (habituation)
- Security Board
- e2e/supporto.ts
- content/main.ts
- build.ts
- riquadro
- scripts
- vite-env.d.ts
- @playwright/test
- Badge

## God Nodes (most connected - your core abstractions)
1. `ProfiloGamification` - 19 edges
2. `TipoMinaccia` - 18 edges
3. `ModalitaEsperienza` - 18 edges
4. `Security Board Implementation Plan` - 18 edges
5. `ArchivioLocaleChrome` - 16 edges
6. `EsitoReazione` - 16 edges
7. `ArchivioLocale` - 15 edges
8. `MinacciaRilevata` - 14 edges
9. `StatoLocale` - 14 edges
10. `avvia()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `Props` --references--> `DatiRiepilogo`  [EXTRACTED]
  apps/web/src/pagine/Impostazioni.tsx → packages/core/src/protocollo.ts
- `3.2 Motore Gamification Adattivo` --references--> `ProfiloGamification`  [INFERRED]
  7_Gantt-Costi_d'Angelo_Security-Board.pdf → 7_Diagrammi-UML_d'Angelo_Security-Board.pdf
- `MotorePolimorfico` --implements--> `RF5 Notifiche Contestuali e Design Polimorfico`  [INFERRED]
  7_Diagrammi-UML_d'Angelo_Security-Board.pdf → Requisiti_funzionali__Security_Board.pdf
- `g()` --calls--> `gestisciBridge()`  [EXTRACTED]
  packages/extension/test/bridge.test.ts → packages/extension/src/sw/bridge.ts
- `Missioni()` --calls--> `moduloSbloccato()`  [EXTRACTED]
  apps/web/src/pagine/Missioni.tsx → packages/core/src/moduli.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Basi psicologiche della gamification** — 7_stato_darte_d_angelo_security_board_gamification, 7_stato_darte_d_angelo_security_board_micro_learning, 7_stato_darte_d_angelo_security_board_fogg_behavior_model, 7_stato_darte_d_angelo_security_board_protection_motivation_theory [EXTRACTED 1.00]
- **Composizione dell indice di postura** — docs_superpowers_specs_2026_12_16_security_board_design_kpi_mtvd_mda_recidiva, docs_superpowers_specs_2026_12_16_security_board_design_missioni_microlearning, docs_superpowers_specs_2026_12_16_security_board_design_indice_di_postura [EXTRACTED 1.00]
- **Flusso di rilevamento, alert polimorfico e reazione** — 7_diagrammi_uml_d_angelo_security_board_analizzatoreeuristico, 7_diagrammi_uml_d_angelo_security_board_motorepolimorfico, 7_diagrammi_uml_d_angelo_security_board_archiviolocale, 7_diagrammi_uml_d_angelo_security_board_modulomicrolearning, 7_diagrammi_uml_d_angelo_security_board_alertcontestuale, 7_diagrammi_uml_d_angelo_security_board_telemetriakpi, 7_diagrammi_uml_d_angelo_security_board_profilogamification [EXTRACTED 1.00]
- **Flusso rilevamento, avviso e reazione** — docs_superpowers_plans_2026_12_16_security_board_analizzatoreeuristico, docs_superpowers_plans_2026_12_16_security_board_gestiscimessaggiopagina, docs_superpowers_plans_2026_12_16_security_board_motorepolimorfico, docs_superpowers_plans_2026_12_16_security_board_mostraavviso, docs_superpowers_plans_2026_12_16_security_board_elaborareazione, docs_superpowers_plans_2026_12_16_security_board_archiviolocale [INFERRED 0.85]
- **Privacy: dati locali, sync opt-in e schema stretto** — docs_superpowers_specs_2026_12_16_security_board_design_criteri_di_fallimento, docs_superpowers_specs_2026_12_16_security_board_design_collocazione_dati, docs_superpowers_specs_2026_12_16_security_board_design_sincronizzazione_opt_in, docs_superpowers_plans_2026_12_16_security_board_syncpayload, docs_superpowers_plans_2026_12_16_security_board_gestiscibridge, docs_superpowers_plans_2026_12_16_security_board_archiviolocalechrome [INFERRED 0.85]
- **Privacy-by-design con elaborazione locale** — requisiti_funzionali__security_board_rnf1, requisiti_funzionali__security_board_rnf2, 7_stato_darte_d_angelo_security_board_privacy_by_design, 7_diagrammi_uml_d_angelo_security_board_archiviolocale [INFERRED 0.85]

## Communities (42 total, 7 thin omitted)

### Community 0 - "ProfiloGamification"
Cohesion: 0.33
Nodes (4): giorniTra(), ProfiloGamification, elaboraReazione(), premia()

### Community 1 - "Architettura dei componenti"
Cohesion: 0.05
Nodes (55): AnalizzatoreEuristico, ArchivioLocale (interfaccia), ArchivioLocaleChrome (AES-GCM, scritture serializzate), chiediEstensione, Server Fastify creaApp, DashboardPostura, elaboraReazione, gestisciBridge / RichiestaBridge (zod) (+47 more)

### Community 2 - "avvisi.ts"
Cohesion: 0.09
Nodes (31): classificaPulsante(), inRiquadroCookie(), osservaConsenso(), REGOLE, SceltaConsenso, NOMI_TRACCIANTI, TRACCIANTI, analizzatore (+23 more)

### Community 3 - "ArchivioLocaleChrome"
Cohesion: 0.24
Nodes (4): StatoLocale, ArchivioInMemoria, ArchivioLocaleChrome, archivio()

### Community 4 - "Dipendenze di sviluppo"
Cohesion: 0.13
Nodes (18): devDependencies, jsdom@31.3.0, @types/chrome@0.3.10, @types/node@26.6.12, typescript@7.0.2, vitest@5.1.2, @vitest/coverage-v8@5.1.2, name (+10 more)

### Community 5 - "Ricerca sull'alert fatigue"
Cohesion: 0.20
Nodes (9): [3] Ayyash et al., 2024, [8] Erendor e Yildirim, 2022, Stato dell'arte: Gamification e Consapevolezza nella Cyber Security, RF2 Valutazione Proattiva della Postura di Sicurezza, RF2.1 Gestione Cookie, RF2.2 Sicurezza del Trasporto (HTTPS/SSL), RF2.3 Anti-Phishing e Social Engineering, RF2.4 Minacce Dinamiche (+1 more)

### Community 7 - "Configurazione TypeScript"
Cohesion: 0.15
Nodes (12): compilerOptions, jsx, lib, module, moduleResolution, noEmit, noUncheckedIndexedAccess, skipLibCheck (+4 more)

### Community 8 - "Avvisi contestuali polimorfici"
Cohesion: 0.20
Nodes (14): AlertContestuale, UC: Analizza pagina web, AnalizzatoreEuristico, UC: Eroga scheda contestuale, MinacciaRilevata, ModuloMicroLearning, MotorePolimorfico, TipoMinaccia (enum) (+6 more)

### Community 9 - "Esperienza adattiva e gamification"
Cohesion: 0.25
Nodes (7): [5] Gasca-Hurtado e Gómez-Álvarez, 2021, [4] Palmas e Niermann, 2022, [14] Silitonga, Lim e Bongso, Gamification Mechanics and AI-Driven Personalization (2025), RF3 Sistema di Gamification e Ricompense, RF4 Micro-learning e Missioni, RF6 Personalizzazione dell'Esperienza (Adattività), RNF5 Accessibilità e Inclusività per Target B2C

### Community 10 - "Milestone e Gantt"
Cohesion: 0.33
Nodes (6): M4 Beta Integrata Completa (S8, 21-27 Dic), M5 Rilascio Finale e Chiusura (31 Dic), Massimo Karol d'Angelo, 4.1 Integrazione End-to-End Estensione e Companion App, 4.2 Test Usabilità, Verifica GDPR e KPI Pilota, WP4 Integrazione, Validazione e Chiusura

### Community 11 - "Package estensione"
Cohesion: 0.22
Nodes (9): dependencies, @sb/core@1.0.0, @sb/core, name, private, scripts, build, type (+1 more)

### Community 12 - "Modelli comportamentali in letteratura"
Cohesion: 0.22
Nodes (6): [1] Alkhazi et al., 2022, [2] AlTamimi et al., 2025, [7] Choi e Young, Security Enhancement based on Protection Motivation Theory (2021), [6] Shah e Agarwal, Cybersecurity Behaviour Through Fogg Behaviour Model (2020), RF1 Architettura Integrata (App ed Estensione), RNF4 Usabilità e Riduzione dell'Attrito Cognitivo (es. <= 2 clic, lettura < 3 s)

### Community 13 - "Package core"
Cohesion: 0.22
Nodes (9): dependencies, zod@4.6.7, exports, zod, name, private, sideEffects, type (+1 more)

### Community 14 - "Casi d'uso utente"
Cohesion: 0.22
Nodes (9): UC: Autenticarsi, UC: Completa missione micro-learning, UC: Configura modalità adattiva, UC: Consulta postura sicurezza, DashboardPostura, ModalitaEsperienza (enum), Utente, UC: Visualizza classifica e badge (+1 more)

### Community 15 - "KPI comportamentali"
Cohesion: 0.28
Nodes (9): Badge, EsitoReazione (enum), PacchettoKPI, ProfiloGamification, TelemetriaKPI, 2.3 Modulo Telemetria KPI Comportamentali, [15] Aditya, Nugraha e Aminanto, Metriche comportamentali (2025), KPI comportamentali (latenza, velocità di azione, recidiva) (+1 more)

### Community 16 - "Metriche e backend"
Cohesion: 0.29
Nodes (7): UC: Calcola KPI comportamentali, UC: Registra reazione alert, UC: Sincronizza metriche aggregate, Dante Lombardi, 3.1 Backend API Privacy-Preserving e DB Metriche Aggregate, 3.2 Motore Gamification Adattivo, WP3 Companion App B2C e Backend Gamification

### Community 17 - "Privacy-by-design"
Cohesion: 0.40
Nodes (5): ArchivioLocale, [13] PP3D: In-Browser Vision-Based Defense (2025), [12] SpoofCatch: Client-Side Protection Against Phishing (2021), RNF1 Privacy-by-Design e Conformità GDPR, RNF2 Elaborazione Locale (Client-Side)

### Community 20 - "auth.ts"
Cohesion: 0.05
Nodes (56): dependencies, fastify@5.12.10, @fastify/cookie@11.1.5, @fastify/rate-limit@11.3.0, @fastify/static@11.0.0, nodemailer@10.6.7, @sb/core@1.0.0, zod@4.6.7 (+48 more)

### Community 21 - "App.tsx"
Cohesion: 0.07
Nodes (43): api, chiama(), ErroreApi, Utente, App(), AreaPersonale(), Collegamento, chiediEstensione() (+35 more)

### Community 22 - "web/package.json"
Cohesion: 0.09
Nodes (27): dependencies, react@19.3.1, react-dom@19.3.1, react-router@8.5.4, @sb/core@1.0.0, devDependencies, @testing-library/dom@10.4.2, @testing-library/react@16.3.3 (+19 more)

### Community 23 - "protocollo.ts"
Cohesion: 0.24
Nodes (5): DashboardPostura, rapidita(), ErroreBridge, secondi, Riepilogo

### Community 24 - "telemetria.ts"
Cohesion: 0.15
Nodes (9): DatiKPI, PacchettoKPI, EsitoReazione, AZIONE_CORRETTIVA, SCARTO_IGNORA, d, pkg(), t (+1 more)

### Community 25 - "TipoMinaccia"
Cohesion: 0.11
Nodes (15): AnalizzatoreEuristico, appartiene(), COMANDI_ESEGUI, COMANDI_TERMINALE, dominioBase(), isHostLocale(), MARCHI, ModuloMicroLearning (+7 more)

### Community 26 - "sw/bridge.ts"
Cohesion: 0.23
Nodes (9): statoIniziale(), media(), settimanaIso(), mostra(), archivioPredefinito(), errore(), gestisciBridge(), ok() (+1 more)

### Community 27 - "ModalitaEsperienza"
Cohesion: 0.31
Nodes (4): ModalitaEsperienza, COMPETITIVA, PRIVATA, Utente

### Community 28 - "archivio-locale.ts"
Cohesion: 0.10
Nodes (19): apri(), areaChrome(), AreaStorage, chiaveLocale(), daBase64(), depositoIdb(), store(), inBase64() (+11 more)

### Community 29 - "ArchivioLocale"
Cohesion: 0.27
Nodes (6): ArchivioLocale, SyncPayload, TelemetriaKPI, DipendenzeBridge, componiPayload(), inviaMetriche()

### Community 30 - "src/index.ts"
Cohesion: 0.28
Nodes (7): due(), giornoLocale(), StatoProfilo, statoProfiloIniziale(), Domanda, CAMPI, Gravita

### Community 31 - "Warning Fatigue (habituation)"
Cohesion: 0.33
Nodes (4): [10] Alert2vec: Eliminating Alert Fatigue, [9] The Mobile Paradox: Interface Friction and 2FA Security, [11] Vance, Anderson et al., How Polymorphic Warnings Reduce Habituation, RF5 Notifiche Contestuali e Design Polimorfico

### Community 33 - "Security Board"
Cohesion: 0.07
Nodes (23): 1. Server e web app, 2. Estensione, 3. Chrome Web Store, Messa in produzione, Prima di pubblicare, Conservazione, Cosa arriva al server, Cosa resta sul dispositivo (+15 more)

### Community 34 - "e2e/supporto.ts"
Cohesion: 0.15
Nodes (11): visita(), Ambiente, APP, avviaAmbiente(), documento(), Nodo, pagina(), PAGINE (+3 more)

### Community 35 - "content/main.ts"
Cohesion: 0.07
Nodes (32): CaratteristichePagina, MODULI, AlertContestuale, INNESCHI, Innesco, MotorePolimorfico, TESTI, Variante (+24 more)

### Community 37 - "build.ts"
Cohesion: 0.15
Nodes (9): esbuild@0.28.2, app, comune, define, dist, icone, LISTA_PROVA, manifest (+1 more)

### Community 39 - "riquadro"
Cohesion: 0.67
Nodes (4): riquadro(), attributo(), testo(), trova()

### Community 41 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, pacchetto, test, typecheck

## Ambiguous Edges - Review These
- `ArchivioLocale (interfaccia)` → `ListaMinacce (bucket in IndexedDB)`  [AMBIGUOUS]
  docs/superpowers/plans/2026-12-16-security-board.md · relation: conceptually_related_to

## Knowledge Gaps
- **34 isolated node(s):** `AZIONE_CORRETTIVA`, `SCARTO_IGNORA`, `ASSENZA_HTTPS`, `COOKIE_TRACCIAMENTO`, `MINACCIA_DINAMICA` (+29 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 220 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@playwright/test` connect `@playwright/test` to `e2e/supporto.ts`, `Dipendenze di sviluppo`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `AZIONE_CORRETTIVA`, `SCARTO_IGNORA`, `ASSENZA_HTTPS` to the rest of the system?**
  _34 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Architettura dei componenti` be split into smaller, more focused modules?**
  _Cohesion score 0.054563492063492064 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App.tsx` to `web/package.json`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `avvisi.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0851063829787234 - nodes in this community are weakly interconnected._
- **Why does `esbuild` connect `build.ts` to `Dipendenze di sviluppo`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `ArchivioLocale (interfaccia)` and `ListaMinacce (bucket in IndexedDB)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._