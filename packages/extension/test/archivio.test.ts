import { EsitoReazione, PacchettoKPI, statoIniziale } from '@sb/core';
import { ArchivioLocaleChrome } from '../src/sw/archivio-locale';
import { chiaveProva, memoria } from './supporto';

const pkg = new PacchettoKPI(1, 1, EsitoReazione.AZIONE_CORRETTIVA, '2026-12-16');

test('i dati salvati sono cifrati e rileggibili', async () => {
  const m = memoria();
  const a = new ArchivioLocaleChrome(m, chiaveProva());
  await a.salvaEventoSenzaURL(pkg);
  expect(JSON.stringify([...m.mappa.values()])).not.toContain('AZIONE_CORRETTIVA');
  expect((await a.leggiStato()).eventi).toEqual([{ ...pkg }]);
});

test('salva solo i quattro campi del pacchetto', async () => {
  const a = new ArchivioLocaleChrome(memoria(), chiaveProva());
  await a.salvaEventoSenzaURL({ ...pkg, url: 'https://segreto.it' } as never);
  expect(JSON.stringify(await a.leggiStato())).not.toContain('segreto');
});

test('venti scritture simultanee: nessuna si perde', async () => {
  const a = new ArchivioLocaleChrome(memoria(), chiaveProva());
  await Promise.all(Array.from({ length: 20 }, () => a.aggiornaStato((s) => void (s.puntiTotali += 1))));
  expect((await a.leggiStato()).puntiTotali).toBe(20);
});

test('chiave diversa o dati corrotti: si riparte da zero senza errori', async () => {
  const m = memoria();
  await new ArchivioLocaleChrome(m, chiaveProva()).salvaEventoSenzaURL(pkg);
  expect(await new ArchivioLocaleChrome(m, chiaveProva()).leggiStato()).toEqual(statoIniziale());
  await m.set('stato', { iv: '???', dati: '???' });
  expect(await new ArchivioLocaleChrome(m, chiaveProva()).leggiStato()).toEqual(statoIniziale());
});
