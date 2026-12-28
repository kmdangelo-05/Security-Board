import { EsitoReazione, elaboraReazione } from '../src';
import { ArchivioInMemoria } from './archivio-memoria';

test('reazione: salva il pacchetto, assegna punti e badge', async () => {
  const archivio = new ArchivioInMemoria();
  const r = await elaboraReazione(archivio, EsitoReazione.AZIONE_CORRETTIVA, 0, 1000, 2000);
  expect(r.deltaPunti).toBeGreaterThanOrEqual(10);
  const s = await archivio.leggiStato();
  expect(s.eventi).toEqual([r.pkg]);
  expect(s.puntiTotali).toBe(r.deltaPunti);
  expect(s.badge).toContain('PRIMA_AZIONE');
});
