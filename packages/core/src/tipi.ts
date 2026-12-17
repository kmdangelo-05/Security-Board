export enum TipoMinaccia {
  ASSENZA_HTTPS = 'ASSENZA_HTTPS',
  COOKIE_TRACCIAMENTO = 'COOKIE_TRACCIAMENTO',
  PHISHING_DOM = 'PHISHING_DOM',
  MINACCIA_DINAMICA = 'MINACCIA_DINAMICA',
}

export enum EsitoReazione {
  AZIONE_CORRETTIVA = 'AZIONE_CORRETTIVA',
  SCARTO_IGNORA = 'SCARTO_IGNORA',
}

export enum ModalitaEsperienza {
  COMPETITIVA = 'COMPETITIVA',
  PRIVATA = 'PRIVATA',
}

export type Gravita = 1 | 2 | 3;

export class MinacciaRilevata {
  readonly idMinaccia: string = crypto.randomUUID();

  constructor(
    readonly tipo: TipoMinaccia,
    readonly gravita: Gravita,
    readonly timestamp: number = Date.now(),
  ) {}

  getTipo(): TipoMinaccia {
    return this.tipo;
  }
}
