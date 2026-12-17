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
