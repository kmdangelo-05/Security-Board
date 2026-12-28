import {
  ModalitaEsperienza,
  ProfiloGamification,
  TelemetriaKPI,
  type ArchivioLocale,
  type StatoLocale,
  type SyncPayload,
} from '@sb/core';

/** Solo dati aggregati: nessun indirizzo, contenuto o evento singolo. */
export function componiPayload(s: StatoLocale, oggi: Date): SyncPayload {
  return {
    punti: s.puntiTotali,
    streak: new ProfiloGamification(structuredClone(s)).streakCorrente(oggi),
    competitiva: s.modalita === ModalitaEsperienza.COMPETITIVA,
    settimane: new TelemetriaKPI().settimanale(s.eventi).slice(-12),
  };
}

/** Restituisce lo stato HTTP, 0 se disattivata o offline. */
export async function inviaMetriche(archivio: ArchivioLocale, scarica: typeof fetch, api: string): Promise<number> {
  const stato = await archivio.leggiStato();
  const { attiva, token } = stato.sync;
  if (!attiva || !token) return 0;
  let risposta: Response;
  try {
    risposta = await scarica(`${api}/api/sync`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(componiPayload(stato, new Date())),
    });
  } catch {
    return 0; // si ritenta al prossimo allarme
  }
  await archivio.aggiornaStato((s) => {
    if (s.sync.token !== token) return;
    if (risposta.status === 401) s.sync = { attiva: false, token: null, ultimoInvio: null };
    else if (risposta.ok) s.sync.ultimoInvio = new Date().toISOString();
  });
  return risposta.status;
}
