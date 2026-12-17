import {
  AnalizzatoreEuristico,
  EsitoReazione,
  MotorePolimorfico,
  ProfiloGamification,
  TipoMinaccia,
  elaboraReazione,
  type AlertContestuale,
  type ArchivioLocale,
  type CaratteristichePagina,
  type MinacciaRilevata,
  type StatoLocale,
} from '@sb/core';
import type { SceltaConsenso } from '../content/consenso';
import type { RispostaAvviso } from '../content/overlay';
import type { AreaStorage } from './archivio-locale';
import { cancellaTraccianti, trovaTraccianti, type ApiCookie } from './cookie';

export type MsgPagina =
  | { tipo: 'ANALIZZA'; c: CaratteristichePagina }
  | { tipo: 'MOSTRATO'; idAlert: string }
  | { tipo: 'REAZIONE'; idAlert: string; r: RispostaAvviso; t0: number }
  | { tipo: 'CONSENSO'; scelta: SceltaConsenso; c: CaratteristichePagina; risorse: string[] };

export type Comando = { tipo: 'VAI'; url: string } | { tipo: 'INDIETRO' } | { tipo: 'NESSUNO' };
export interface EsitoPagina {
  deltaPunti: number;
  comando: Comando;
}

export interface Dipendenze {
  archivio: ArchivioLocale;
  sessione: AreaStorage;
  lista: { contiene(hostname: string): Promise<boolean> };
  cookie: ApiCookie;
  rispondeHttps(url: string): Promise<boolean>;
  casuale?: () => number;
}

interface Sospeso {
  tipo: TipoMinaccia;
  hostHash: string;
  variante: string;
  gravita: number;
  risorse: string[];
}

const analizzatore = new AnalizzatoreEuristico();

async function sha256(testo: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function gestisciMessaggioPagina(
  msg: MsgPagina,
  mittente: { url: string },
  dip: Dipendenze,
): Promise<AlertContestuale | EsitoPagina | null> {
  const url = new URL(mittente.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const hostHash = await sha256(url.hostname);
  const stato = await dip.archivio.leggiStato();

  const crea = async (m: MinacciaRilevata, haModulo: boolean, risorse: string[] = []) => {
    // si ripropone solo se la minaccia è diventata più grave (es. è comparso il campo password)
    if (Number((await dip.sessione.get(`mostrato:${hostHash}:${m.tipo}`)) ?? 0) >= m.gravita) return null;
    // la fiducia vale per quel tipo di avviso, mai per lista nera e phishing
    if (stato.sitiFidati.includes(`${hostHash}:${m.tipo}`)) return null;
    if (await dip.sessione.get(`falso:${hostHash}`)) return null;
    const alert = new MotorePolimorfico(dip.casuale).gestisciMinaccia(m, { storico: stato.storicoTemplate, haModulo });
    const sospeso: Sospeso = { tipo: m.tipo, hostHash, variante: alert.varianteGrafica, gravita: m.gravita, risorse };
    await dip.sessione.set(`avviso:${alert.idAlert}`, sospeso);
    return alert;
  };

  switch (msg.tipo) {
    case 'ANALIZZA': {
      // hostname e protocollo vengono dal mittente, non dal contenuto del messaggio
      const c = { ...msg.c, hostname: url.hostname };
      const inLista = await dip.lista.contiene(url.hostname);
      const m = analizzatore.analizzaPagina(c, url.protocol === 'https:', 0, inLista);
      return m ? crea(m, c.haCampoPassword) : null;
    }

    case 'CONSENSO': {
      if (msg.scelta !== 'ACCETTA_TUTTO') {
        if (await dip.sessione.get(`premiato:${hostHash}`)) return null;
        await dip.sessione.set(`premiato:${hostHash}`, true);
        const deltaPunti = await dip.archivio.aggiornaStato((s) => premia(s));
        return { deltaPunti, comando: { tipo: 'NESSUNO' } };
      }
      const trovati = await trovaTraccianti(dip.cookie, url.href, msg.risorse);
      const m = analizzatore.analizzaPagina({ ...msg.c, hostname: url.hostname }, true, trovati.length);
      return m?.tipo === TipoMinaccia.COOKIE_TRACCIAMENTO ? crea(m, false, msg.risorse) : null;
    }

    case 'MOSTRATO': {
      const sospeso = (await dip.sessione.get(`avviso:${msg.idAlert}`)) as Sospeso | null | undefined;
      if (!sospeso || sospeso.hostHash !== hostHash) return null;
      // le minacce gravi ricompaiono finché non ricevono risposta
      if (sospeso.gravita < 3) await dip.sessione.set(`mostrato:${hostHash}:${sospeso.tipo}`, sospeso.gravita);
      await dip.archivio.aggiornaStato((s) => {
        s.storicoTemplate = [...s.storicoTemplate, sospeso.variante].slice(-20);
      });
      return null;
    }

    case 'REAZIONE': {
      const sospeso = (await dip.sessione.get(`avviso:${msg.idAlert}`)) as Sospeso | null | undefined;
      if (!sospeso || sospeso.hostHash !== hostHash) return null;
      await dip.sessione.set(`avviso:${msg.idAlert}`, null);
      await dip.sessione.set(`mostrato:${hostHash}:${sospeso.tipo}`, sospeso.gravita);
      const { scelta, tFocus, tClick } = msg.r;
      if (scelta === 'FALSO_ALLARME') {
        // una pagina ostile può indurre questo clic: per le minacce gravi non diventa mai permanente
        if (sospeso.gravita === 3) await dip.sessione.set(`falso:${hostHash}`, true);
        else await dip.archivio.aggiornaStato((s) => void s.sitiFidati.push(`${hostHash}:${sospeso.tipo}`));
        return { deltaPunti: 0, comando: { tipo: 'NESSUNO' } };
      }
      const esito = scelta === 'AZIONE' ? EsitoReazione.AZIONE_CORRETTIVA : EsitoReazione.SCARTO_IGNORA;
      const { deltaPunti } = await elaboraReazione(dip.archivio, esito, msg.t0, tFocus, tClick);
      return { deltaPunti, comando: scelta === 'AZIONE' ? await correggi(sospeso, url, dip) : { tipo: 'NESSUNO' } };
    }

    default:
      return null;
  }
}

function premia(s: StatoLocale): number {
  const profilo = new ProfiloGamification(s);
  const delta = profilo.premiaSceltaCorretta();
  profilo.verificaBadge();
  return delta;
}

async function correggi(sospeso: Sospeso, url: URL, dip: Dipendenze): Promise<Comando> {
  switch (sospeso.tipo) {
    case TipoMinaccia.ASSENZA_HTTPS: {
      const sicuro = new URL(url);
      sicuro.protocol = 'https:';
      return (await dip.rispondeHttps(sicuro.href)) ? { tipo: 'VAI', url: sicuro.href } : { tipo: 'INDIETRO' };
    }
    case TipoMinaccia.COOKIE_TRACCIAMENTO:
      await cancellaTraccianti(dip.cookie, url.href, sospeso.risorse);
      return { tipo: 'NESSUNO' };
    default:
      return { tipo: 'INDIETRO' };
  }
}
