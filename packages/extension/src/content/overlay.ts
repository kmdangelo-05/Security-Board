import type { AlertContestuale } from '@sb/core';
// nel pacchetto è un data URL: nessuna risorsa dell'estensione esposta alle pagine
import logo from '../../icone/48.png';

export type RispostaAvviso = { scelta: 'AZIONE' | 'IGNORA' | 'FALSO_ALLARME'; tFocus: number; tClick: number };

// stessi colori, caratteri e pulsanti della web app (apps/web/src/stile.css)
const STILE = `
.carta { --inchiostro: #0f172a; --grigio: #5b6678; --fondo: #fff; --riga: #e2e8f0; --tono: #4f46e5;
  position: fixed; z-index: 2147483647; box-sizing: border-box; width: min(390px, calc(100vw - 24px));
  max-height: calc(100vh - 24px); overflow: auto; padding: 18px; text-align: left;
  font: 15px/1.5 'Segoe UI Variable Text', 'Segoe UI', 'Avenir Next', system-ui, sans-serif; color: var(--inchiostro);
  background: var(--fondo); border: 1px solid var(--riga); border-radius: 18px;
  box-shadow: 0 4px 8px rgb(15 23 42 / .14), 0 20px 48px rgb(15 23 42 / .28); }
.testa { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-weight: 800; letter-spacing: -.01em; }
.stemma { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 12px;
  color: var(--tono); background: color-mix(in srgb, var(--tono) 14%, transparent); }
img { width: 36px; height: 36px; }
svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
p { margin: 0 0 14px; }
.messaggio { font-size: 18px; font-weight: 700; line-height: 1.35; letter-spacing: -.01em; }
.scheda { margin: 6px 0 0; padding: 12px 14px; border-left: 4px solid var(--tono); border-radius: 0 12px 12px 0;
  background: color-mix(in srgb, var(--tono) 9%, transparent); }
.scheda[hidden] { display: none; }
.azioni { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; }
button { font: inherit; font-weight: 700; cursor: pointer; border-radius: 12px; padding: 10px 16px; margin: 0;
  border: 1px solid var(--riga); background: transparent; color: var(--inchiostro); }
button[data-scelta="AZIONE"], button[data-scelta="INDIETRO"] { color: #fff; border-color: transparent;
  background: linear-gradient(135deg, #4f46e5, #0e7490); }
button:hover { filter: brightness(1.08); box-shadow: 0 6px 18px rgb(79 70 229 / .25); }
button.testo { justify-self: start; text-align: left; padding: 4px 0; border: 0; border-radius: 4px; background: none; box-shadow: none;
  font-weight: 500; font-size: 14px; color: var(--grigio); text-decoration: underline; }
button.testo[aria-expanded] { justify-self: end; color: var(--tono); }
button:focus-visible { outline: 3px solid #0891b2; outline-offset: 2px; }

/* quattro forme diverse: l'avviso cambia aspetto per non diventare invisibile con l'abitudine */
.banner-alto { --tono: #b45309; top: 12px; left: 50%; translate: -50% 0; width: min(760px, calc(100vw - 24px));
  border-top: 5px solid #f59e0b; }
.scheda-angolo { right: 16px; bottom: 16px; }
.centro-modale { --tono: #b91c1c; top: 50%; left: 50%; translate: -50% -50%; width: min(420px, calc(100vw - 24px));
  padding: 26px; text-align: center; box-shadow: 0 0 0 100vmax rgb(11 16 32 / .65), 0 20px 48px rgb(0 0 0 / .4); }
.centro-modale .testa { flex-direction: column; }
.centro-modale .stemma { width: 64px; height: 64px; border-radius: 20px; }
.centro-modale .stemma svg { width: 40px; height: 40px; }
.centro-modale .scheda { text-align: left; }
.barra-laterale { --tono: #0e7490; top: 12px; bottom: 12px; left: 12px; width: min(330px, calc(100vw - 24px));
  display: flex; flex-direction: column; justify-content: center; border-left: 6px solid #0891b2; }
.stato { display: flex; align-items: center; gap: 12px; right: 16px; bottom: 16px; width: auto;
  max-width: min(390px, calc(100vw - 24px)); padding: 14px 18px 14px 14px; font-weight: 700; }

@media (prefers-color-scheme: dark) {
  .carta { --inchiostro: #e8edf7; --grigio: #9aa7bd; --fondo: #141b2f; --riga: #273149; --tono: #8b93ff; }
  .banner-alto { --tono: #fbbf24; }
  .centro-modale { --tono: #f87171; }
  .barra-laterale { --tono: #22d3ee; }
}
@media (prefers-reduced-motion: no-preference) {
  .carta { animation: sale .4s cubic-bezier(.2, .8, .2, 1) both; }
  .banner-alto { animation-name: scende; }
  .centro-modale { animation-name: appare; }
  .barra-laterale { animation-name: scorre; }
}
@keyframes sale { from { opacity: 0; transform: translateY(20px) scale(.97); } }
@keyframes scende { from { opacity: 0; transform: translateY(-24px); } }
@keyframes appare { from { opacity: 0; transform: scale(.92); } }
@keyframes scorre { from { opacity: 0; transform: translateX(-32px); } }
`;

function contenitore(doc: Document) {
  const host = doc.createElement('div');
  // il CSS della pagina non deve poter nascondere o spostare l'avviso
  host.style.setProperty('all', 'initial', 'important');
  const radice = host.attachShadow({ mode: 'closed' });
  const stile = doc.createElement('style');
  stile.textContent = STILE;
  radice.append(stile);
  return { host, radice };
}

function elemento<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, testo = '', classe = '') {
  const e = doc.createElement(tag);
  e.textContent = testo; // mai innerHTML
  if (classe) e.className = classe;
  return e;
}

/** Il logo, con il nome: chi legge deve capire chi lo sta avvisando. Se la pagina blocca le immagini resta lo scudo. */
function scudo(doc: Document): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z', 'M9 12l2 2 4-4']) {
    const tratto = doc.createElementNS(NS, 'path');
    tratto.setAttribute('d', d);
    svg.append(tratto);
  }
  const stemma = elemento(doc, 'span', '', 'stemma');
  const immagine = elemento(doc, 'img');
  immagine.alt = '';
  immagine.addEventListener('error', () => immagine.replaceWith(svg));
  immagine.src = logo;
  stemma.append(immagine);
  return stemma;
}

function testata(doc: Document): HTMLElement {
  const t = elemento(doc, 'div', '', 'testa');
  t.append(scudo(doc), elemento(doc, 'span', 'Security Board'));
  return t;
}

export function mostraAvviso(
  doc: Document,
  a: AlertContestuale,
  on: (r: RispostaAvviso) => void,
  orologio: () => number,
): () => void {
  const { host, radice } = contenitore(doc);
  const carta = elemento(doc, 'div', '', `carta ${a.varianteGrafica}`);
  carta.setAttribute('role', 'alertdialog');
  carta.setAttribute('aria-label', 'Avviso di Security Board');

  let tFocus: number | null = null;
  const fissaFocus = () => (tFocus ??= orologio());
  carta.addEventListener('pointerenter', fissaFocus);
  carta.addEventListener('focusin', fissaFocus);

  const pulsante = (testo: string, scelta: RispostaAvviso['scelta'], classe = '') => {
    const b = elemento(doc, 'button', testo, classe);
    b.type = 'button';
    b.dataset.scelta = scelta;
    b.addEventListener('click', (ev) => {
      // ignora i clic generati dallo script della pagina
      if (ev.isTrusted === false && typeof chrome !== 'undefined' && chrome.runtime?.id) return;
      const tClick = orologio();
      chiudi();
      on({ scelta, tFocus: tFocus ?? tClick, tClick });
    });
    return b;
  };

  const scheda = elemento(doc, 'p', a.testoScheda, 'scheda');
  scheda.hidden = true;
  const scopri = elemento(doc, 'button', 'Scopri di più', 'testo');
  scopri.type = 'button';
  scopri.setAttribute('aria-expanded', 'false');
  scopri.addEventListener('click', () => {
    scheda.hidden = !scheda.hidden;
    scopri.setAttribute('aria-expanded', String(!scheda.hidden));
  });

  const azioni = elemento(doc, 'div', '', 'azioni');
  azioni.append(
    pulsante(a.etichettaAzione, 'AZIONE'),
    pulsante('Ignora', 'IGNORA'),
    pulsante('Sito sicuro, era un falso allarme', 'FALSO_ALLARME', 'testo'),
    scopri,
  );
  carta.append(testata(doc), elemento(doc, 'p', a.messaggio, 'messaggio'), azioni, scheda);
  radice.append(carta);

  // nel "top layer", dove disponibile, nessun elemento della pagina può coprirlo
  if (typeof host.showPopover === 'function') host.popover = 'manual';
  const inserisci = () => {
    doc.documentElement.append(host);
    if (host.popover === 'manual') host.showPopover();
  };
  let reinserimenti = 0;
  // il limite evita un ciclo infinito con una pagina che continua a rimuoverlo
  const sorveglia = new MutationObserver(() => {
    if (host.parentNode !== doc.documentElement && reinserimenti++ < 20) inserisci();
  });
  const chiudi = () => {
    sorveglia.disconnect();
    host.remove();
  };
  inserisci();
  sorveglia.observe(doc.documentElement, { childList: true });
  return chiudi;
}

/** Messaggio in un angolo; restituisce la funzione che lo toglie. Con durata 0 resta finché non lo si toglie. */
export function mostraStato(doc: Document, testo: string, durataMs = 0): () => void {
  const { host, radice } = contenitore(doc);
  const carta = elemento(doc, 'div', '', 'carta stato');
  carta.setAttribute('role', 'status');
  carta.append(scudo(doc), elemento(doc, 'span', testo));
  radice.append(carta);
  doc.documentElement.append(host);
  if (durataMs) setTimeout(() => host.remove(), durataMs);
  return () => host.remove();
}

export function mostraFeedback(doc: Document, deltaPunti: number): void {
  if (deltaPunti === 0) return;
  mostraStato(doc, deltaPunti > 0 ? `Ottimo! +${deltaPunti} punti` : `${deltaPunti} punti`, 2500);
}

/** Riquadro con un messaggio e delle scelte: si chiude al primo clic. */
export function mostraScelta(doc: Document, testo: string, scelte: { testo: string; scelta: string; su: () => void }[]): void {
  const { host, radice } = contenitore(doc);
  const carta = elemento(doc, 'div', '', 'carta scheda-angolo');
  carta.setAttribute('role', 'alertdialog');
  carta.setAttribute('aria-label', 'Avviso di Security Board');
  const azioni = elemento(doc, 'div', '', 'azioni');
  for (const s of scelte) {
    const b = elemento(doc, 'button', s.testo);
    b.type = 'button';
    b.dataset.scelta = s.scelta;
    b.addEventListener('click', () => {
      host.remove();
      s.su();
    });
    azioni.append(b);
  }
  carta.append(testata(doc), elemento(doc, 'p', testo, 'messaggio'), azioni);
  radice.append(carta);
  doc.documentElement.append(host);
}
