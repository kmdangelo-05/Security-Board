import type { AreaStorage } from './archivio-locale';

// Phishing.Database (licenza MIT). Il download non contiene dati dell'utente.
export const URL_LISTA =
  'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt';
const BUCKET = 1024;
const MINIMO_RIGHE = 1000; // sotto questa soglia il file è considerato troncato

function bucket(testo: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < testo.length; i++) h = Math.imul(h ^ testo.charCodeAt(i), 0x01000193);
  return (h >>> 0) % BUCKET;
}

export class ListaMinacce {
  constructor(
    private readonly deposito: AreaStorage,
    private readonly scarica: typeof fetch,
  ) {}

  async aggiorna(): Promise<boolean> {
    try {
      const risposta = await this.scarica(URL_LISTA, { cache: 'no-cache' });
      if (!risposta.ok) return false;
      const domini = (await risposta.text())
        .split('\n')
        .map((r) => r.trim().toLowerCase())
        .filter((r) => r && !r.startsWith('#'));
      if (domini.length < MINIMO_RIGHE) return false;
      const gruppi: string[][] = Array.from({ length: BUCKET }, () => []);
      for (const d of domini) gruppi[bucket(d)]!.push(d);
      // si scrive nella metà non attiva e si scambia solo alla fine
      const nuovo = (await this.prefisso()) === 'a' ? 'b' : 'a';
      for (let i = 0; i < BUCKET; i++) await this.deposito.set(`lista:${nuovo}:${i}`, gruppi[i]!.join('\n'));
      await this.deposito.set('lista:attiva', nuovo);
      return true;
    } catch {
      return false;
    }
  }

  async contiene(hostname: string): Promise<boolean> {
    const prefisso = await this.prefisso();
    if (!prefisso) return false;
    const base = hostname.toLowerCase().replace(/^www\./, '');
    for (const h of [base, `www.${base}`]) {
      const gruppo = (await this.deposito.get(`lista:${prefisso}:${bucket(h)}`)) as string | undefined;
      if (gruppo?.split('\n').includes(h)) return true;
    }
    return false;
  }

  private async prefisso() {
    return (await this.deposito.get('lista:attiva')) as 'a' | 'b' | undefined;
  }
}
