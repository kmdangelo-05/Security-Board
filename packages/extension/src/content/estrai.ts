import type { CaratteristichePagina } from '@sb/core';

const MAX_TESTO = 20_000;
const MAX_LINK = 200;
const ESCLUSI = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

export function estraiCaratteristiche(doc: Document, loc: { hostname: string }): CaratteristichePagina {
  const password = [...doc.querySelectorAll<HTMLInputElement>('input[type="password"]')];
  const hostAzioni = new Set<string>();
  for (const campo of password) {
    const azione = campo.form?.getAttribute('action');
    if (!azione) continue;
    try {
      const host = new URL(azione, doc.baseURI).hostname;
      if (host) hostAzioni.add(host);
    } catch {
      /* azione non interpretabile */
    }
  }

  let testo = '';
  if (doc.body) {
    const nodi = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */);
    for (let n = nodi.nextNode(); n && testo.length < MAX_TESTO; n = nodi.nextNode()) {
      if (!ESCLUSI.has(n.parentElement?.tagName ?? '')) testo += `${n.textContent} `;
    }
  }

  const link: CaratteristichePagina['link'] = [];
  for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    link.push({ testo: (a.textContent ?? '').trim().slice(0, 200), host: a.hostname });
    if (link.length === MAX_LINK) break;
  }

  return {
    hostname: loc.hostname,
    haCampoPassword: password.length > 0,
    hostAzioniPassword: [...hostAzioni],
    testoVisibile: testo.slice(0, MAX_TESTO),
    link,
  };
}
