import type { AlertContestuale } from '@sb/core';

export type RispostaAvviso = { scelta: 'AZIONE' | 'IGNORA' | 'FALSO_ALLARME'; tFocus: number; tClick: number };

const STILE = `
.carta { font: 15px/1.4 system-ui, sans-serif; background: #fff; color: #14202e; box-sizing: border-box;
  border: 2px solid #14202e; border-radius: 12px; padding: 16px; box-shadow: 0 8px 32px rgb(0 0 0 / .35);
  position: fixed; z-index: 2147483647; max-width: min(380px, calc(100vw - 24px)); }
.banner-alto { top: 12px; left: 50%; transform: translateX(-50%); max-width: min(720px, calc(100vw - 24px));
  background: #fff4cc; border-color: #7a5200; }
.scheda-angolo { right: 16px; bottom: 16px; }
.centro-modale { top: 50%; left: 50%; transform: translate(-50%, -50%); border-color: #9b1c1c;
  box-shadow: 0 0 0 100vmax rgb(0 0 0 / .55); }
.barra-laterale { top: 12px; left: 12px; background: #e8f1ff; border-color: #14427a; }
p { margin: 0 0 12px; }
.messaggio { font-weight: 700; font-size: 17px; }
button { font: inherit; cursor: pointer; border-radius: 8px; padding: 8px 12px; margin: 0 8px 8px 0;
  border: 1px solid #14202e; background: #fff; color: #14202e; }
button[data-scelta="AZIONE"] { background: #14602f; border-color: #14602f; color: #fff; font-weight: 700; }
button.testo { border: 0; background: none; text-decoration: underline; padding: 4px; }
button:focus-visible { outline: 3px solid #1a5fd0; outline-offset: 2px; }
@media (prefers-reduced-motion: no-preference) { .carta { animation: entra .25s ease-out; } }
@keyframes entra { from { opacity: 0; } }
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

  const scheda = elemento(doc, 'p', a.testoScheda);
  scheda.hidden = true;
  const scopri = elemento(doc, 'button', 'Scopri di più', 'testo');
  scopri.type = 'button';
  scopri.setAttribute('aria-expanded', 'false');
  scopri.addEventListener('click', () => {
    scheda.hidden = !scheda.hidden;
    scopri.setAttribute('aria-expanded', String(!scheda.hidden));
  });

  const azioni = elemento(doc, 'div');
  azioni.append(
    pulsante(a.etichettaAzione, 'AZIONE'),
    pulsante('Ignora', 'IGNORA'),
    pulsante('Sito sicuro, era un falso allarme', 'FALSO_ALLARME', 'testo'),
    scopri,
  );
  carta.append(elemento(doc, 'p', a.messaggio, 'messaggio'), azioni, scheda);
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

export function mostraFeedback(doc: Document, deltaPunti: number): void {
  if (deltaPunti === 0) return;
  const { host, radice } = contenitore(doc);
  const testo = deltaPunti > 0 ? `Ottimo! +${deltaPunti} punti` : `${deltaPunti} punti`;
  const carta = elemento(doc, 'div', testo, 'carta scheda-angolo');
  carta.setAttribute('role', 'status');
  radice.append(carta);
  doc.documentElement.append(host);
  setTimeout(() => host.remove(), 2500);
}
