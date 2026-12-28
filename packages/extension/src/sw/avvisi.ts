import {
  AnalizzatoreEuristico,
  EsitoReazione,
  MotorePolimorfico,
  ProfiloGamification,
  TipoMinaccia,
  elaboraReazione,
  primoPremioDelGiorno,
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
  | { tipo: 'CHIUDI' }
  | { tipo: 'REAZIONE'; idAlert: string; r: RispostaAvviso; t0: number }
  | { tipo: 'CONSENSO'; scelta: SceltaConsenso; c: CaratteristichePagina; risorse: string[] };

export type Comando = { tipo: 'VAI'; url: string } | { tipo: 'INDIETRO' } | { tipo: 'NIENTE_HTTPS' } | { tipo: 'NESSUNO' };
/** Cosa dire alla pagina che si carica dopo «Passa a HTTPS»; false: il sito è tornato su HTTP. */
export interface ConfermaHttps {
  suHttps: boolean;
  deltaPunti: number;
}
const VALIDITA_CONFERMA_MS = 30_000;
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
  chiudiScheda?(id: number): Promise<void>;
  /** La classifica non deve aspettare l'invio periodico. */
  puntiCambiati?(): void;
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
  mittente: { url: string; scheda?: number },
  dip: Dipendenze,
): Promise<AlertContestuale | EsitoPagina | ConfermaHttps | null> {
  const url = new URL(mittente.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const hostHash = await sha256(url.hostname);
  const stato = await dip.archivio.leggiStato();

  const crea = async (m: MinacciaRilevata, haModulo: boolean, risorse: string[] = []) => {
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
      // la scheda, non l'host: il passaggio a HTTPS può finire su www. o su un altro sottodominio
      const chiave = `https:${mittente.scheda}`;
      const attesa = (await dip.sessione.get(chiave)) as { deltaPunti: number; scade: number } | null | undefined;
      if (attesa) {
        await dip.sessione.set(chiave, null);
        if (attesa.scade > Date.now()) return { suHttps: url.protocol === 'https:', deltaPunti: attesa.deltaPunti };
      }
      // hostname e protocollo vengono dal mittente, non dal contenuto del messaggio
      const c = { ...msg.c, hostname: url.hostname };
      const inLista = await dip.lista.contiene(url.hostname);
      const m = analizzatore.analizzaPagina(c, url.protocol === 'https:', 0, inLista);
      return m ? crea(m, c.haCampoPassword) : null;
    }

    case 'CONSENSO': {
      if (msg.scelta !== 'ACCETTA_TUTTO') {
        const deltaPunti = await dip.archivio.aggiornaStato((s) => premia(s, `${hostHash}:CONSENSO`));
        if (deltaPunti) dip.puntiCambiati?.();
        return deltaPunti ? { deltaPunti, comando: { tipo: 'NESSUNO' } } : null;
      }
      const trovati = await trovaTraccianti(dip.cookie, url.href, msg.risorse);
      const m = analizzatore.analizzaPagina({ ...msg.c, hostname: url.hostname }, true, trovati.length);
      return m?.tipo === TipoMinaccia.COOKIE_TRACCIAMENTO ? crea(m, false, msg.risorse) : null;
    }

    case 'MOSTRATO': {
      const sospeso = (await dip.sessione.get(`avviso:${msg.idAlert}`)) as Sospeso | null | undefined;
      if (!sospeso || sospeso.hostHash !== hostHash) return null;
      await dip.archivio.aggiornaStato((s) => {
        s.storicoTemplate = [...s.storicoTemplate, sospeso.variante].slice(-20);
      });
      return null;
    }

    case 'REAZIONE': {
      const sospeso = (await dip.sessione.get(`avviso:${msg.idAlert}`)) as Sospeso | null | undefined;
      if (!sospeso || sospeso.hostHash !== hostHash) return null;
      await dip.sessione.set(`avviso:${msg.idAlert}`, null);
      const { scelta, tFocus, tClick } = msg.r;
      if (scelta === 'FALSO_ALLARME') {
        // una pagina ostile può indurre questo clic: per le minacce gravi non diventa mai permanente
        if (sospeso.gravita === 3) await dip.sessione.set(`falso:${hostHash}`, true);
        else await dip.archivio.aggiornaStato((s) => void s.sitiFidati.push(`${hostHash}:${sospeso.tipo}`));
        return { deltaPunti: 0, comando: { tipo: 'NESSUNO' } };
      }
      const esito = scelta === 'AZIONE' ? EsitoReazione.AZIONE_CORRETTIVA : EsitoReazione.SCARTO_IGNORA;
      const chiave = `${hostHash}:${sospeso.tipo}`;
      const { deltaPunti } = await elaboraReazione(dip.archivio, esito, msg.t0, tFocus, tClick, new Date(), chiave);
      if (deltaPunti) dip.puntiCambiati?.();
      const comando: Comando = scelta === 'AZIONE' ? await correggi(sospeso, url, dip) : { tipo: 'NESSUNO' };
      if (comando.tipo === 'VAI')
        await dip.sessione.set(`https:${mittente.scheda}`, { deltaPunti, scade: Date.now() + VALIDITA_CONFERMA_MS });
      return { deltaPunti, comando };
    }

    case 'CHIUDI': {
      if (mittente.scheda !== undefined) await dip.chiudiScheda?.(mittente.scheda);
      return null;
    }

    default:
      return null;
  }
}

function premia(s: StatoLocale, chiave: string): number {
  if (!primoPremioDelGiorno(s, chiave, new Date())) return 0;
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
      return (await dip.rispondeHttps(sicuro.href)) ? { tipo: 'VAI', url: sicuro.href } : { tipo: 'NIENTE_HTTPS' };
    }
    case TipoMinaccia.COOKIE_TRACCIAMENTO:
      await cancellaTraccianti(dip.cookie, url.href, sospeso.risorse);
      return { tipo: 'NESSUNO' };
    default:
      return { tipo: 'INDIETRO' };
  }
}
