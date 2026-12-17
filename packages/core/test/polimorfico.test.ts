import { MODULI, MinacciaRilevata, MotorePolimorfico, TipoMinaccia, moduloSbloccato } from '../src';

const m = new MotorePolimorfico();

test('mai la stessa variante due volte di fila', () => {
  for (let i = 0; i < 50; i++) expect(m.selezionaVariante(['banner-alto'])).not.toBe('banner-alto');
});

test('per ogni minaccia: messaggio breve, gravi subito, 3 moduli', () => {
  for (const tipo of Object.values(TipoMinaccia)) {
    const a = m.gestisciMinaccia(new MinacciaRilevata(tipo, 3), { storico: [], haModulo: true });
    expect(a.messaggio.split(/\s+/).length).toBeLessThanOrEqual(12);
    expect(a.innesco).toBe('IMMEDIATO');
    expect(a.testoScheda.length).toBeGreaterThan(0);
    expect(MODULI.filter((x) => x.categoria === tipo)).toHaveLength(3);
  }
});

test('innesco variabile per minacce lievi con modulo, immediato senza', () => {
  const lieve = new MinacciaRilevata(TipoMinaccia.ASSENZA_HTTPS, 1);
  const inneschi = [0, 0.5, 0.99].map((v) => new MotorePolimorfico(() => v).gestisciMinaccia(lieve, { storico: [], haModulo: true }).innesco);
  expect(new Set(inneschi)).toEqual(new Set(['IMMEDIATO', 'FOCUS_CAMPO', 'INVIO_MODULO']));
  expect(new MotorePolimorfico(() => 0.99).gestisciMinaccia(lieve, { storico: [], haModulo: false }).innesco).toBe('IMMEDIATO');
});

test('moduli: sblocco progressivo e quiz', () => {
  expect(moduloSbloccato('https-1', [])).toBe(true);
  expect(moduloSbloccato('https-2', [])).toBe(false);
  expect(moduloSbloccato('https-2', ['https-1'])).toBe(true);
  expect(moduloSbloccato('inesistente-1', [])).toBe(false);
  for (const mod of MODULI) {
    const giuste = mod.domande.map((q) => q.corretta);
    expect(mod.domande.length).toBeGreaterThanOrEqual(2);
    expect(mod.valutaQuiz(giuste)).toBe(true);
    expect(mod.valutaQuiz([])).toBe(false);
    expect(mod.scheda.split(/\s+/).length).toBeLessThanOrEqual(80);
    for (const q of mod.domande) expect(q.opzioni[q.corretta]).toBeDefined();
  }
});
