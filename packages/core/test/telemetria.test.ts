import { Cronometro, DashboardPostura, EsitoReazione, PacchettoKPI, TelemetriaKPI } from '../src';

const t = new TelemetriaKPI();
const d = new DashboardPostura();
const { AZIONE_CORRETTIVA: AZIONE, SCARTO_IGNORA: SCARTO } = EsitoReazione;
const pkg = (l: number, a: number, e: EsitoReazione, giorno = '2026-12-16') => new PacchettoKPI(l, a, e, giorno);

test('calcolo in secondi, mai negativo, pacchetto anonimo', () => {
  const k = t.calcolaKPI(1000, 3000, 3500, AZIONE);
  expect(k).toMatchObject({ latenzaMTVD: 2, durataMDA: 0.5 });
  expect(k.isAnonimizzato()).toBe(true);
  expect(t.calcolaKPI(5000, 1000, 0, AZIONE)).toMatchObject({ latenzaMTVD: 0, durataMDA: 0 });
});

test('riepilogo: MDA solo sulle azioni correttive', () => {
  expect(t.riepilogo([pkg(2, 1, AZIONE), pkg(4, 9, SCARTO)])).toEqual({ mtvdMedioSec: 3, mdaMedioSec: 1, tassoRecidiva: 0.5, n: 2 });
});

test('indice di postura', () => {
  expect(d.calcolaPostura({ mtvdMedioSec: 1, mdaMedioSec: 1, tassoRecidiva: 0, n: 1 }, 1)).toBe(100);
  expect(d.calcolaPostura({ mtvdMedioSec: 10, mdaMedioSec: null, tassoRecidiva: 1, n: 1 }, 0)).toBe(0);
  expect(d.calcolaPostura(t.riepilogo([]), 1)).toBeNull();
});

test('settimane ISO ordinate', () => {
  const s = t.settimanale([pkg(1, 1, AZIONE, '2027-01-04'), pkg(1, 1, AZIONE, '2027-01-01')]);
  expect(s.map((x) => x.settimana)).toEqual(['2026-W53', '2027-W01']);
});

test('il cronometro conta solo il tempo visibile', () => {
  let ora = 0;
  const c = new Cronometro(() => ora);
  ora = 100; c.pausa(); c.pausa();
  ora = 5100; c.riprendi();
  ora = 5150;
  expect(c.ora()).toBe(150);
});
