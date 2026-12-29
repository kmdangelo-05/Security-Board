import {
  ModalitaEsperienza,
  ProfiloGamification,
  TelemetriaKPI,
  type ArchivioLocale,
  type StatoLocale,
  type SyncPayload,
} from '@sb/core';

interface Online {
  punti: number;
  streak: number;
  competitiva?: boolean;
  profilo?: SyncPayload['profilo'] | null;
}

/** Unisce i dati del server a quelli del browser senza perdere nulla di ciò che c'è già. */
function unisci(s: StatoLocale, online: Online): void {
  const nuovo = s.ultimoGiornoAttivo === null && s.missioniCompletate.length === 0;
  const p = online.profilo;
  s.puntiTotali = Math.max(s.puntiTotali, online.punti);
  if (p) {
    s.missioniCompletate = [...new Set([...s.missioniCompletate, ...p.missioni])];
    s.badge = [...new Set([...s.badge, ...p.badge])];
  }
  // modalità e penalità si riprendono solo in un profilo appena creato
  if (nuovo && s.modalita === ModalitaEsperienza.PRIVATA) {
    if (online.competitiva) s.modalita = ModalitaEsperienza.COMPETITIVA;
    if (p) s.penalitaAttive = p.penalita;
  }
  // senza data salvata (dati vecchi) la serie riparte come se l'ultimo giorno fosse ieri
  const ieri = new Date();
  ieri.setDate(ieri.getDate() - 1);
  const giorno = p ? p.ultimoGiorno : [ieri.getFullYear(), ieri.getMonth() + 1, ieri.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  if (online.streak > 0 && giorno && (s.ultimoGiornoAttivo === null || (p && giorno > s.ultimoGiornoAttivo))) {
    s.streakGiorni = online.streak;
    s.ultimoGiornoAttivo = giorno;
  }
}

/** Solo riepiloghi e progressi: nessun indirizzo, contenuto o evento singolo. */
export function componiPayload(s: StatoLocale, oggi: Date): SyncPayload {
  return {
    punti: s.puntiTotali,
    streak: new ProfiloGamification(structuredClone(s)).streakCorrente(oggi),
    competitiva: s.modalita === ModalitaEsperienza.COMPETITIVA,
    settimane: new TelemetriaKPI().settimanale(s.eventi).slice(-12),
    profilo: {
      missioni: s.missioniCompletate,
      badge: s.badge,
      ultimoGiorno: s.ultimoGiornoAttivo,
      penalita: s.penalitaAttive,
    },
  };
}

/** Restituisce lo stato HTTP, 0 se disattivata o offline. */
export async function inviaMetriche(archivio: ArchivioLocale, scarica: typeof fetch, api: string): Promise<number> {
  const stato = await archivio.leggiStato();
  const { attiva, token } = stato.sync;
  if (!attiva || !token) return 0;
  const autorizzazione = { authorization: `Bearer ${token}` };
  let risposta: Response;
  try {
    let daInviare = stato;
    // al primo invio con questo token si recupera quanto è già sul server, per non sovrascriverlo
    if (stato.sync.ultimoInvio === null) {
      risposta = await scarica(`${api}/api/sync`, { credentials: 'omit', headers: autorizzazione });
      if (!risposta.ok) return await esito(risposta);
      if (risposta.status === 200) {
        const online = (await risposta.json()) as Online;
        await archivio.aggiornaStato((s) => {
          if (s.sync.token === token) unisci(s, online);
        });
        daInviare = await archivio.leggiStato();
        if (daInviare.sync.token !== token) return 0;
      }
    }
    risposta = await scarica(`${api}/api/sync`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'content-type': 'application/json', ...autorizzazione },
      body: JSON.stringify(componiPayload(daInviare, new Date())),
    });
  } catch {
    return 0; // si ritenta al prossimo allarme
  }
  return esito(risposta);

  async function esito(r: Response): Promise<number> {
    await archivio.aggiornaStato((s) => {
      if (s.sync.token !== token) return;
      if (r.status === 401) s.sync = { attiva: false, token: null, ultimoInvio: null };
      else if (r.ok) s.sync.ultimoInvio = new Date().toISOString();
    });
    return r.status;
  }
}
