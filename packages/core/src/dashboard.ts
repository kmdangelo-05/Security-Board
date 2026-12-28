import type { Riepilogo } from './telemetria';

const rapidita = (secondi: number | null) => (secondi === null ? 0 : Math.min(1, Math.max(0, (10 - secondi) / 9)));

export class DashboardPostura {
  /** Indice 0..100, oppure null se non ci sono avvisi registrati. */
  calcolaPostura(k: Riepilogo, quotaMissioni: number): number | null {
    if (k.n === 0) return null;
    return Math.round(
      50 * (1 - (k.tassoRecidiva ?? 0)) + 20 * rapidita(k.mtvdMedioSec) + 15 * rapidita(k.mdaMedioSec) + 15 * quotaMissioni,
    );
  }
}
