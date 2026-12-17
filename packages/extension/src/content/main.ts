import { Cronometro, type AlertContestuale } from '@sb/core';
import type { Comando, EsitoPagina, MsgPagina } from '../sw/avvisi';
import { osservaConsenso } from './consenso';
import { estraiCaratteristiche } from './estrai';
import { mostraAvviso, mostraFeedback, type RispostaAvviso } from './overlay';

export function avvia(doc: Document, loc: { hostname: string }, chiama: (m: MsgPagina) => Promise<unknown>): void {
  // dopo un aggiornamento dell'estensione la chiamata può lanciare: la pagina non deve risentirne
  const invia = async (m: MsgPagina) => {
    try {
      return await chiama(m);
    } catch {
      return null;
    }
  };
  const crono = new Cronometro(() => performance.now());
  const visibilita = () => (doc.visibilityState === 'hidden' ? crono.pausa() : crono.riprendi());
  doc.addEventListener('visibilitychange', visibilita);
  visibilita();

  let aperto: { gravita: number; chiudi: () => void } | null = null;

  const estrai = () => {
    performance.mark('sb-inizio');
    const c = estraiCaratteristiche(doc, loc);
    performance.measure('sb-analisi', 'sb-inizio');
    return c;
  };

  function esegui(comando: Comando) {
    if (comando.tipo === 'VAI') location.replace(comando.url);
    if (comando.tipo === 'INDIETRO') {
      if (history.length > 1) history.back();
      else location.replace('about:blank');
    }
  }

  function mostra(a: AlertContestuale, dopoScarto?: () => void) {
    if (aperto && aperto.gravita >= a.minaccia.gravita) return;
    aperto?.chiudi();
    const t0 = crono.ora();
    const reagisci = async (r: RispostaAvviso) => {
      aperto = null;
      const esito = (await invia({ tipo: 'REAZIONE', idAlert: a.idAlert, r, t0 })) as EsitoPagina | null;
      if (esito) mostraFeedback(doc, esito.deltaPunti);
      if (r.scelta !== 'AZIONE') dopoScarto?.();
      else if (esito) setTimeout(() => esegui(esito.comando), 900);
    };
    aperto = { gravita: a.minaccia.gravita, chiudi: mostraAvviso(doc, a, (r) => void reagisci(r), () => crono.ora()) };
    void invia({ tipo: 'MOSTRATO', idAlert: a.idAlert });
  }

  const CAMPO_PASSWORD = 'input[type="password"]';

  function presenta(a: AlertContestuale) {
    // senza un modulo da inviare l'avviso non comparirebbe mai: si ripiega sul focus
    const innesco = a.innesco === 'INVIO_MODULO' && !doc.querySelector(`form ${CAMPO_PASSWORD}`) ? 'FOCUS_CAMPO' : a.innesco;
    if (innesco === 'FOCUS_CAMPO') {
      if (doc.activeElement?.tagName === 'INPUT') return mostra(a);
      const suFocus = (ev: Event) => {
        if ((ev.target as Element).tagName !== 'INPUT') return;
        doc.removeEventListener('focusin', suFocus, true);
        mostra(a);
      };
      doc.addEventListener('focusin', suFocus, true);
    } else if (innesco === 'INVIO_MODULO') {
      const suInvio = (ev: Event) => {
        const { target, submitter } = ev as SubmitEvent;
        const modulo = target as HTMLFormElement;
        // ricerche e iscrizioni non si toccano; si ferma l'invio solo se l'avviso comparirà davvero
        if (!modulo.querySelector(CAMPO_PASSWORD) || (aperto && aperto.gravita >= a.minaccia.gravita)) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        doc.removeEventListener('submit', suInvio, true);
        mostra(a, () => modulo.requestSubmit(submitter));
      };
      doc.addEventListener('submit', suInvio, true);
    } else mostra(a);
  }

  const analizza = async () => {
    const a = (await invia({ tipo: 'ANALIZZA', c: estrai() })) as AlertContestuale | null | undefined;
    if (a) presenta(a);
  };
  void analizza();

  // pagine dinamiche: il campo password può comparire dopo il caricamento, anche più volte
  let presente = !!doc.querySelector(CAMPO_PASSWORD);
  let attesa: ReturnType<typeof setTimeout> | undefined;
  new MutationObserver(() => {
    attesa ??= setTimeout(() => {
      attesa = undefined;
      const ora = !!doc.querySelector(CAMPO_PASSWORD);
      if (ora && !presente) void analizza();
      presente = ora;
    }, 200);
  }).observe(doc.documentElement, { childList: true, subtree: true });

  osservaConsenso(doc, (scelta) => {
    // si aspetta che il sito abbia scritto i suoi cookie
    setTimeout(async () => {
      const risorse = [...new Set(performance.getEntriesByType('resource').map((e) => new URL(e.name).hostname))].slice(0, 300);
      const r = (await invia({ tipo: 'CONSENSO', scelta, c: estrai(), risorse })) as AlertContestuale | EsitoPagina | null;
      if (!r) return;
      if ('minaccia' in r) presenta(r);
      else mostraFeedback(doc, r.deltaPunti);
    }, 1500);
  });
}
