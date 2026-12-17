import type { ArchivioLocale } from './archivio';
import { ProfiloGamification } from './gamification';
import { TelemetriaKPI, type PacchettoKPI } from './telemetria';
import type { EsitoReazione } from './tipi';

/** Flusso del diagramma di sequenza: KPI, salvataggio, punti. */
export async function elaboraReazione(
  archivio: ArchivioLocale,
  esito: EsitoReazione,
  t0: number,
  tFocus: number,
  tClick: number,
  data = new Date(),
): Promise<{ pkg: PacchettoKPI; deltaPunti: number }> {
  const pkg = new TelemetriaKPI().calcolaKPI(t0, tFocus, tClick, esito, data);
  await archivio.salvaEventoSenzaURL(pkg);
  const deltaPunti = await archivio.aggiornaStato((s) => {
    const profilo = new ProfiloGamification(s);
    const delta = profilo.elaboraEsito(esito, s.modalita, data);
    profilo.verificaBadge();
    return delta;
  });
  return { pkg, deltaPunti };
}
