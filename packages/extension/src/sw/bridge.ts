import {
  DashboardPostura,
  MODULI,
  ProfiloGamification,
  RichiestaBridge,
  TelemetriaKPI,
  moduloSbloccato,
  statoIniziale,
  type ArchivioLocale,
  type DatiRiepilogo,
  type ErroreBridge,
  type Risposta,
  type StatoLocale,
} from '@sb/core';

export interface DipendenzeBridge {
  archivio: ArchivioLocale;
  appOrigin: string;
  sincronizza?: () => void;
}

const ok = (dati: unknown = null): Risposta => ({ ok: true, dati });
const errore = (e: ErroreBridge): Risposta => ({ ok: false, errore: e });

export function riepiloga(s: StatoLocale, oggi = new Date()): DatiRiepilogo {
  const telemetria = new TelemetriaKPI();
  const kpi = telemetria.riepilogo(s.eventi);
  const profilo = new ProfiloGamification(structuredClone(s));
  return {
    punti: s.puntiTotali,
    streak: profilo.streakCorrente(oggi),
    badge: profilo.verificaBadge().map((b) => b.codice),
    modalita: s.modalita,
    penalitaAttive: s.penalitaAttive,
    postura: new DashboardPostura().calcolaPostura(kpi, s.missioniCompletate.length / MODULI.length),
    kpi,
    settimane: telemetria.settimanale(s.eventi).slice(-12),
    missioniCompletate: s.missioniCompletate,
    syncAttiva: s.sync.attiva,
  };
}

export async function gestisciBridge(richiesta: unknown, origine: string, dip: DipendenzeBridge): Promise<Risposta> {
  if (origine !== dip.appOrigin) return errore('ORIGINE');
  const letta = RichiestaBridge.safeParse(richiesta);
  if (!letta.success) return errore('SCHEMA');
  const r = letta.data;
  const { archivio } = dip;

  switch (r.tipo) {
    case 'PING':
      return ok();
    case 'GET_RIEPILOGO': {
      const stato = await archivio.leggiStato();
      // ogni visita al sito porta sul server i progressi più recenti
      if (stato.sync.attiva) dip.sincronizza?.();
      return ok(riepiloga(stato));
    }
    case 'GET_MISSIONI': {
      const { missioniCompletate } = await archivio.leggiStato();
      return ok(
        MODULI.map((m) => ({
          idModulo: m.idModulo,
          completata: missioniCompletate.includes(m.idModulo),
          sbloccata: moduloSbloccato(m.idModulo, missioniCompletate),
        })),
      );
    }
    case 'COMPLETA_MISSIONE': {
      const esito = await archivio.aggiornaStato((s) => {
        const modulo = MODULI.find((m) => m.idModulo === r.idModulo);
        if (!modulo || !moduloSbloccato(r.idModulo, s.missioniCompletate)) return errore('MISSIONE_BLOCCATA');
        if (!modulo.valutaQuiz(r.risposte)) return errore('QUIZ_ERRATO');
        const profilo = new ProfiloGamification(s);
        const punti = profilo.completaMissione(r.idModulo);
        profilo.verificaBadge();
        return ok({ punti });
      });
      if (esito.ok) dip.sincronizza?.();
      return esito;
    }
    case 'IMPOSTA_MODALITA': {
      const condivide = await archivio.aggiornaStato((s) => {
        s.modalita = r.modalita;
        s.penalitaAttive = r.penalitaAttive;
        return s.sync.attiva;
      });
      // chi torna privato deve uscire subito dalla classifica
      if (condivide) dip.sincronizza?.();
      return ok();
    }
    case 'COLLEGA_ACCOUNT':
      return archivio.aggiornaStato((s) => {
        if (s.utenteCollegato && s.utenteCollegato !== r.idUtente) {
          if (!r.azzera) return errore('ACCOUNT_DIVERSO');
          Object.assign(s, statoIniziale());
        }
        s.utenteCollegato = r.idUtente;
        return ok();
      });
    case 'ATTIVA_SYNC': {
      await archivio.aggiornaStato((s) => void (s.sync = { attiva: true, token: r.token, ultimoInvio: null }));
      dip.sincronizza?.();
      return ok();
    }
    case 'DISATTIVA_SYNC':
      return archivio.aggiornaStato((s) => {
        s.sync = { attiva: false, token: null, ultimoInvio: null };
        return ok();
      });
    case 'ESPORTA': {
      const { sitiFidati: _, sync, ...resto } = await archivio.leggiStato();
      return ok({ ...resto, sync: { attiva: sync.attiva, ultimoInvio: sync.ultimoInvio } });
    }
  }
}
