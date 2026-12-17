import type { RichiestaBridge, Risposta } from '@sb/core';

// ID di sviluppo; in produzione VITE_EXTENSION_ID è quello assegnato dal Chrome Web Store
const ID = import.meta.env.VITE_EXTENSION_ID ?? 'pcdohoidgedhibdjmdmaikkmemafbmko';

export type RispostaEstensione<T> = Risposta<T> | { ok: false; errore: 'ASSENTE' };

export async function chiediEstensione<T = null>(richiesta: RichiestaBridge): Promise<RispostaEstensione<T>> {
  const assente = { ok: false, errore: 'ASSENTE' } as const;
  const runtime = (globalThis as { chrome?: { runtime?: { sendMessage?: (id: string, m: unknown) => Promise<unknown> } } }).chrome
    ?.runtime;
  if (!runtime?.sendMessage) return assente;
  const scadenza = new Promise<undefined>((ok) => setTimeout(ok, 3000));
  try {
    return ((await Promise.race([runtime.sendMessage(ID, richiesta), scadenza])) as Risposta<T>) ?? assente;
  } catch {
    return assente;
  }
}
