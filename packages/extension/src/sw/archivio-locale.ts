import { statoIniziale, type ArchivioLocale, type DatiKPI, type StatoLocale } from '@sb/core';

export interface AreaStorage {
  get(k: string): Promise<unknown>;
  set(k: string, v: unknown): Promise<void>;
}

const MAX_EVENTI = 5000;
const inBase64 = (b: Uint8Array) => btoa(Array.from(b, (x) => String.fromCharCode(x)).join(''));
const daBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export class ArchivioLocaleChrome implements ArchivioLocale {
  readonly cifrato = true;
  private coda: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly storage: AreaStorage,
    private readonly chiave: () => Promise<CryptoKey>,
  ) {}

  async leggiStato(): Promise<StatoLocale> {
    const salvato = (await this.storage.get('stato')) as { iv: string; dati: string } | undefined;
    if (!salvato) return statoIniziale();
    const chiave = await this.chiave();
    try {
      const chiaro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: daBase64(salvato.iv) }, chiave, daBase64(salvato.dati));
      return { ...statoIniziale(), ...JSON.parse(new TextDecoder().decode(chiaro)) };
    } catch {
      return statoIniziale(); // dati illeggibili o chiave persa
    }
  }

  aggiornaStato<T>(f: (s: StatoLocale) => T): Promise<T> {
    const esecuzione = this.coda.then(async () => {
      const stato = await this.leggiStato();
      const risultato = f(stato);
      await this.scrivi(stato);
      return risultato;
    });
    this.coda = esecuzione.catch(() => {});
    return esecuzione;
  }

  async getStoricoTemplate(): Promise<string[]> {
    return (await this.leggiStato()).storicoTemplate;
  }

  async salvaEventoSenzaURL({ latenzaMTVD, durataMDA, esito, timestampAggregato }: DatiKPI): Promise<void> {
    await this.aggiornaStato((s) => {
      s.eventi = [...s.eventi, { latenzaMTVD, durataMDA, esito, timestampAggregato }].slice(-MAX_EVENTI);
    });
  }

  private async scrivi(stato: StatoLocale): Promise<void> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const dati = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      await this.chiave(),
      new TextEncoder().encode(JSON.stringify(stato)),
    );
    await this.storage.set('stato', { iv: inBase64(iv), dati: inBase64(new Uint8Array(dati)) });
  }
}

const richiesta = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, ko) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });

let db: Promise<IDBDatabase> | undefined;
function apri() {
  if (!db) {
    const r = indexedDB.open('security-board', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    db = richiesta(r);
  }
  return db;
}

export function depositoIdb(): AreaStorage {
  const store = async (modo: IDBTransactionMode) => (await apri()).transaction('kv', modo).objectStore('kv');
  return {
    get: async (k) => richiesta((await store('readonly')).get(k)),
    set: async (k, v) => void (await richiesta((await store('readwrite')).put(v, k))),
  };
}

export function areaChrome(area: chrome.storage.StorageArea): AreaStorage {
  return {
    get: async (k) => (await area.get(k))[k],
    set: (k, v) => area.set({ [k]: v }),
  };
}

let chiave: Promise<CryptoKey> | undefined;
/** Chiave AES-GCM non estraibile, conservata in IndexedDB. */
export function chiaveLocale(): Promise<CryptoKey> {
  chiave ??= (async () => {
    const deposito = depositoIdb();
    const esistente = (await deposito.get('chiave')) as CryptoKey | undefined;
    if (esistente) return esistente;
    const nuova = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await deposito.set('chiave', nuova);
    return nuova;
  })();
  return chiave;
}

export const archivioPredefinito = () => new ArchivioLocaleChrome(areaChrome(chrome.storage.local), chiaveLocale);
