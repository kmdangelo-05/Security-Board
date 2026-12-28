export type SceltaConsenso = 'ACCETTA_TUTTO' | 'RIFIUTA' | 'SOLO_NECESSARI';

const REGOLE: [SceltaConsenso, RegExp][] = [
  ['SOLO_NECESSARI', /^((accetta|accetto|accept|use|allow) )?(solo|only)( (i|quelli))?( cookie)? (necessari|essenziali|tecnici|necessary|essential)( cookies?)?$/],
  ['SOLO_NECESSARI', /^only (necessary|essential)( cookies)?$/],
  ['RIFIUTA', /^((rifiuta|rifiuto|nega|reject|decline|deny)( (tutti|tutto|all))?( i cookie| cookies)?|continua senza accettare)$/],
  ['ACCETTA_TUTTO', /^(accetta|accetto|accept|consenti|allow)( (tutti|tutto|all))?( i cookie| cookies| e chiudi| and close)?$/],
];

export function classificaPulsante(testo: string): SceltaConsenso | null {
  const t = testo.toLowerCase().replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim();
  return REGOLE.find(([, re]) => re.test(t))?.[0] ?? null;
}

/** Il pulsante vale come scelta solo se sta in un riquadro che parla di cookie. */
function inRiquadroCookie(el: Element): boolean {
  let n: Element | null = el.parentElement;
  for (let i = 0; n && i < 6 && n.tagName !== 'BODY' && n.tagName !== 'HTML' && n.tagName !== 'FORM'; i++, n = n.parentElement) {
    if (/cookie/i.test((n.textContent ?? '').slice(0, 3000))) return true;
  }
  return false;
}

export function osservaConsenso(doc: Document, su: (s: SceltaConsenso) => void): void {
  doc.addEventListener(
    'click',
    (ev) => {
      const b = (ev.target as Element | null)?.closest?.('button, a, [role="button"], input[type="button"], input[type="submit"]');
      if (!b) return;
      const scelta = classificaPulsante((b as HTMLInputElement).value || b.textContent || '');
      if (scelta && inRiquadroCookie(b)) su(scelta);
    },
    true,
  );
}
