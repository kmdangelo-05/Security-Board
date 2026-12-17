import { EsitoReazione, ModalitaEsperienza } from './tipi';

export interface StatoProfilo {
  puntiTotali: number;
  streakGiorni: number;
  ultimoGiornoAttivo: string | null;
  penalitaAttive: boolean;
  badge: string[];
  missioniCompletate: string[];
}

export function statoProfiloIniziale(): StatoProfilo {
  return { puntiTotali: 0, streakGiorni: 0, ultimoGiornoAttivo: null, penalitaAttive: false, badge: [], missioniCompletate: [] };
}

const due = (n: number) => String(n).padStart(2, '0');

/** Giorno di calendario locale, 'YYYY-MM-DD'. */
export function giornoLocale(d: Date): string {
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

const giorniTra = (da: string, a: string) => Math.round((Date.parse(a) - Date.parse(da)) / 86_400_000);

export class Badge {
  constructor(
    readonly codice: string,
    public nome: string,
    public descrizione: string,
    private readonly regola: (punti: number, streak: number, missioni: number) => boolean,
  ) {}

  isSbloccato(punti: number, streak: number, missioni = 0): boolean {
    return this.regola(punti, streak, missioni);
  }
}

export const BADGE: Badge[] = [
  new Badge('PRIMA_AZIONE', 'Primo passo', 'Hai guadagnato i primi punti.', (p) => p > 0),
  new Badge('STREAK_3', 'Tre di fila', 'Tre giorni consecutivi di attenzione.', (_, s) => s >= 3),
  new Badge('STREAK_7', 'Settimana sicura', 'Sette giorni consecutivi di attenzione.', (_, s) => s >= 7),
  new Badge('PUNTI_100', 'Sentinella', 'Hai raggiunto 100 punti.', (p) => p >= 100),
  new Badge('PUNTI_500', 'Guardiano', 'Hai raggiunto 500 punti.', (p) => p >= 500),
  new Badge('TUTTE_MISSIONI', 'Percorso completo', 'Hai completato tutte le missioni.', (_, __, m) => m >= 12),
];

export class ProfiloGamification {
  constructor(
    readonly stato: StatoProfilo,
    private readonly casuale: () => number = Math.random,
  ) {}

  /** Restituisce la variazione di punti effettivamente applicata. */
  elaboraEsito(esito: EsitoReazione, mod: ModalitaEsperienza, data = new Date()): number {
    if (esito === EsitoReazione.AZIONE_CORRETTIVA) {
      this.aggiornaStreak(data);
      return this.somma(10 + Math.floor(this.casuale() * 6));
    }
    const penalizza = mod === ModalitaEsperienza.COMPETITIVA && this.stato.penalitaAttive;
    return penalizza ? this.somma(-5) : 0;
  }

  premiaSceltaCorretta(data = new Date()): number {
    this.aggiornaStreak(data);
    return this.somma(10);
  }

  completaMissione(idModulo: string, data = new Date()): number {
    if (this.stato.missioniCompletate.includes(idModulo)) return 0;
    this.stato.missioniCompletate.push(idModulo);
    this.aggiornaStreak(data);
    return this.somma(20);
  }

  aggiornaStreak(data: Date): void {
    const oggi = giornoLocale(data);
    const ultimo = this.stato.ultimoGiornoAttivo;
    const distanza = ultimo ? giorniTra(ultimo, oggi) : null;
    if (distanza !== null && distanza <= 0) return; // stesso giorno, o orologio spostato indietro
    this.stato.streakGiorni = distanza === 1 ? this.stato.streakGiorni + 1 : 1;
    this.stato.ultimoGiornoAttivo = oggi;
  }

  streakCorrente(oggi: Date): number {
    const ultimo = this.stato.ultimoGiornoAttivo;
    return ultimo && giorniTra(ultimo, giornoLocale(oggi)) <= 1 ? this.stato.streakGiorni : 0;
  }

  verificaBadge(): Badge[] {
    const { puntiTotali, streakGiorni, missioniCompletate, badge } = this.stato;
    for (const b of BADGE) {
      if (!badge.includes(b.codice) && b.isSbloccato(puntiTotali, streakGiorni, missioniCompletate.length)) badge.push(b.codice);
    }
    return BADGE.filter((b) => badge.includes(b.codice));
  }

  private somma(delta: number): number {
    const prima = this.stato.puntiTotali;
    this.stato.puntiTotali = Math.max(0, prima + delta);
    return this.stato.puntiTotali - prima;
  }
}
