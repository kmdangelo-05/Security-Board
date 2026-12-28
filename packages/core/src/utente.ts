import { ModalitaEsperienza } from './tipi';

export class Utente {
  modalita: ModalitaEsperienza = ModalitaEsperienza.PRIVATA;

  constructor(
    readonly id: string,
    public pseudonimo: string,
    private readonly verifica: (token: string) => Promise<boolean>,
  ) {}

  autentica(token: string): Promise<boolean> {
    return this.verifica(token);
  }

  impostaModalita(m: ModalitaEsperienza): void {
    this.modalita = m;
  }
}
