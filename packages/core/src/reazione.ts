import type { ArchivioLocale, StatoLocale } from './archivio';
import { ProfiloGamification, giornoLocale } from './gamification';
import { TelemetriaKPI, type PacchettoKPI } from './telemetria';
import { EsitoReazione } from './tipi';

/** Vero la prima volta nella giornata per quella chiave, e la segna. Le voci dei giorni passati si buttano. */
export function primoPremioDelGiorno(s: StatoLocale, chiave: string, data: Date): boolean {
  const oggi = giornoLocale(data);
  s.premiati = s.premiati.filter((v) => v.startsWith(oggi));
  const voce = `${oggi} ${chiave}`;
  if (s.premiati.includes(voce)) return false;
  s.premiati.push(voce);
  return true;
}

/** Flusso del diagramma di sequenza: KPI, salvataggio, punti. */
export async function elaboraReazione(
  archivio: ArchivioLocale,
  esito: EsitoReazione,
  t0: number,
  tFocus: number,
  tClick: number,
  data = new Date(),
  /** La stessa scelta corretta dà punti una volta al giorno. */
  chiave?: string,
): Promise<{ pkg: PacchettoKPI; deltaPunti: number }> {
  const pkg = new TelemetriaKPI().calcolaKPI(t0, tFocus, tClick, esito, data);
  await archivio.salvaEventoSenzaURL(pkg);
  const deltaPunti = await archivio.aggiornaStato((s) => {
    const profilo = new ProfiloGamification(s);
    const ripetuta = esito === EsitoReazione.AZIONE_CORRETTIVA && chiave && !primoPremioDelGiorno(s, chiave, data);
    // una scelta ripetuta non dà punti; la serie è già stata aggiornata dalla prima
    const delta = ripetuta ? 0 : profilo.elaboraEsito(esito, s.modalita, data);
    profilo.verificaBadge();
    return delta;
  });
  return { pkg, deltaPunti };
}
