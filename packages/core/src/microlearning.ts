import type { TipoMinaccia } from './tipi';

export interface Domanda {
  testo: string;
  opzioni: string[];
  corretta: number;
}

export class ModuloMicroLearning {
  readonly puntiBonus = 20;

  constructor(
    readonly idModulo: string,
    public titolo: string,
    public categoria: TipoMinaccia,
    public scheda: string,
    public domande: Domanda[],
  ) {}

  getScheda(tipo: TipoMinaccia): string {
    return tipo === this.categoria ? this.scheda : '';
  }

  valutaQuiz(risposte: number[]): boolean {
    return risposte.length === this.domande.length && this.domande.every((d, i) => d.corretta === risposte[i]);
  }
}
