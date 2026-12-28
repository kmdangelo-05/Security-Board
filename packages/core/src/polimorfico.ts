import { MODULI } from './moduli';
import { TipoMinaccia, type MinacciaRilevata } from './tipi';

export const VARIANTI = ['banner-alto', 'scheda-angolo', 'centro-modale', 'barra-laterale'] as const;
export type Variante = (typeof VARIANTI)[number];
const INNESCHI = ['IMMEDIATO', 'FOCUS_CAMPO', 'INVIO_MODULO'] as const;
export type Innesco = (typeof INNESCHI)[number];

export interface AlertContestuale {
  readonly idAlert: string;
  minaccia: MinacciaRilevata;
  varianteGrafica: Variante;
  innesco: Innesco;
  messaggio: string;
  etichettaAzione: string;
  testoScheda: string;
  idModulo: string;
}

const TESTI: Record<TipoMinaccia, [messaggio: string, azione: string]> = {
  [TipoMinaccia.ASSENZA_HTTPS]: ['Connessione non cifrata: chi è in rete può leggerti.', 'Passa a HTTPS'],
  [TipoMinaccia.COOKIE_TRACCIAMENTO]: ['Questo sito può seguirti. Vuoi cancellare i traccianti?', 'Cancella traccianti'],
  [TipoMinaccia.PHISHING_DOM]: ['Possibile truffa: non inserire dati in questa pagina.', 'Lascia la pagina'],
  [TipoMinaccia.MINACCIA_DINAMICA]: ['Sito segnalato come pericoloso. Lascialo subito.', 'Lascia la pagina'],
};

export class MotorePolimorfico {
  constructor(private readonly casuale: () => number = Math.random) {}

  selezionaVariante(storico: string[]): Variante {
    return this.estrai(VARIANTI.filter((v) => v !== storico.at(-1)));
  }

  gestisciMinaccia(m: MinacciaRilevata, ctx: { storico: string[]; haModulo: boolean }): AlertContestuale {
    const [messaggio, etichettaAzione] = TESTI[m.tipo];
    const modulo = this.estrai(MODULI.filter((x) => x.categoria === m.tipo));
    return {
      idAlert: crypto.randomUUID(),
      minaccia: m,
      varianteGrafica: this.selezionaVariante(ctx.storico),
      innesco: m.gravita === 3 || !ctx.haModulo ? 'IMMEDIATO' : this.estrai(INNESCHI),
      messaggio,
      etichettaAzione,
      testoScheda: modulo.getScheda(m.tipo),
      idModulo: modulo.idModulo,
    };
  }

  private estrai<T>(elenco: readonly T[]): T {
    return elenco[Math.floor(this.casuale() * elenco.length)]!;
  }
}
