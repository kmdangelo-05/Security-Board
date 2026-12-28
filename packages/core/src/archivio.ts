import { statoProfiloIniziale, type StatoProfilo } from './gamification';
import type { DatiKPI } from './telemetria';
import { ModalitaEsperienza } from './tipi';

export interface StatoLocale extends StatoProfilo {
  versione: 1;
  modalita: ModalitaEsperienza;
  eventi: DatiKPI[];
  storicoTemplate: string[];
  /** SHA-256 degli hostname segnati come sicuri. */
  sitiFidati: string[];
  /** «giorno hash:tipo» delle scelte premiate oggi: ogni sito dà punti una volta al giorno. */
  premiati: string[];
  utenteCollegato: string | null;
  sync: { attiva: boolean; token: string | null; ultimoInvio: string | null };
}

export function statoIniziale(): StatoLocale {
  return {
    ...statoProfiloIniziale(),
    versione: 1,
    modalita: ModalitaEsperienza.PRIVATA,
    eventi: [],
    storicoTemplate: [],
    sitiFidati: [],
    premiati: [],
    utenteCollegato: null,
    sync: { attiva: false, token: null, ultimoInvio: null },
  };
}

export interface ArchivioLocale {
  readonly cifrato: true;
  leggiStato(): Promise<StatoLocale>;
  /** Le modifiche sono serializzate: nessuna scrittura si perde. */
  aggiornaStato<T>(f: (s: StatoLocale) => T): Promise<T>;
  getStoricoTemplate(): Promise<string[]>;
  salvaEventoSenzaURL(pkg: DatiKPI): Promise<void>;
}
