import { statoIniziale, type ArchivioLocale, type PacchettoKPI, type StatoLocale } from '../src';

export class ArchivioInMemoria implements ArchivioLocale {
  readonly cifrato = true;
  stato: StatoLocale = statoIniziale();

  async leggiStato() {
    return structuredClone(this.stato);
  }
  async aggiornaStato<T>(f: (s: StatoLocale) => T): Promise<T> {
    return f(this.stato);
  }
  async getStoricoTemplate() {
    return [...this.stato.storicoTemplate];
  }
  async salvaEventoSenzaURL(pkg: PacchettoKPI) {
    this.stato.eventi.push(pkg);
  }
}
