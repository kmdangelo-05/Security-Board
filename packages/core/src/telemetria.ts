import { giornoLocale } from './gamification';
import { EsitoReazione } from './tipi';

export interface DatiKPI {
  latenzaMTVD: number;
  durataMDA: number;
  esito: EsitoReazione;
  timestampAggregato: string;
}

const CAMPI: string[] = ['latenzaMTVD', 'durataMDA', 'esito', 'timestampAggregato'] satisfies (keyof DatiKPI)[];

export class PacchettoKPI implements DatiKPI {
  constructor(
    readonly latenzaMTVD: number,
    readonly durataMDA: number,
    readonly esito: EsitoReazione,
    readonly timestampAggregato: string,
  ) {}

  isAnonimizzato(): boolean {
    return Object.keys(this).every((k) => CAMPI.includes(k));
  }
}

export interface Riepilogo {
  mtvdMedioSec: number | null;
  mdaMedioSec: number | null;
  tassoRecidiva: number | null;
  n: number;
}

const media = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);

/** Settimana ISO 8601 di un giorno 'YYYY-MM-DD'. */
function settimanaIso(giorno: string): string {
  const d = new Date(`${giorno}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // giovedì della stessa settimana
  const anno = d.getUTCFullYear();
  const n = Math.floor((d.getTime() - Date.UTC(anno, 0, 1)) / (7 * 86_400_000)) + 1;
  return `${anno}-W${String(n).padStart(2, '0')}`;
}

export class TelemetriaKPI {
  /** Tempi in millisecondi in ingresso, secondi in uscita. */
  calcolaKPI(t0: number, tFocus: number, tClick: number, esito: EsitoReazione, data = new Date()): PacchettoKPI {
    const sec = (ms: number) => Math.max(0, ms) / 1000;
    return new PacchettoKPI(sec(tFocus - t0), sec(tClick - tFocus), esito, giornoLocale(data));
  }

  riepilogo(eventi: DatiKPI[]): Riepilogo {
    const corrette = eventi.filter((e) => e.esito === EsitoReazione.AZIONE_CORRETTIVA);
    return {
      mtvdMedioSec: media(eventi.map((e) => e.latenzaMTVD)),
      mdaMedioSec: media(corrette.map((e) => e.durataMDA)),
      tassoRecidiva: eventi.length ? (eventi.length - corrette.length) / eventi.length : null,
      n: eventi.length,
    };
  }

  settimanale(eventi: DatiKPI[]): (Riepilogo & { settimana: string })[] {
    const gruppi = Map.groupBy(eventi, (e) => settimanaIso(e.timestampAggregato));
    return [...gruppi.keys()].sort().map((settimana) => ({ settimana, ...this.riepilogo(gruppi.get(settimana)!) }));
  }
}

/** Misura solo il tempo in cui la scheda è visibile. */
export class Cronometro {
  private pausaDa: number | null = null;
  private escluso = 0;
  private readonly inizio: number;

  constructor(private readonly orologio: () => number) {
    this.inizio = orologio();
  }

  ora(): number {
    return (this.pausaDa ?? this.orologio()) - this.inizio - this.escluso;
  }

  pausa(): void {
    this.pausaDa ??= this.orologio();
  }

  riprendi(): void {
    if (this.pausaDa === null) return;
    this.escluso += this.orologio() - this.pausaDa;
    this.pausaDa = null;
  }
}
