import { EsitoReazione, ModalitaEsperienza, ProfiloGamification, statoProfiloIniziale } from '../src';

const { AZIONE_CORRETTIVA: AZIONE, SCARTO_IGNORA: SCARTO } = EsitoReazione;
const { PRIVATA, COMPETITIVA } = ModalitaEsperienza;

test('punti: bonus variabile, penalità solo in competitiva se attive, mai sotto zero', () => {
  const p = new ProfiloGamification(statoProfiloIniziale(), () => 0.99);
  expect(p.elaboraEsito(AZIONE, PRIVATA, new Date(2026, 11, 16))).toBe(15);
  expect(p.elaboraEsito(SCARTO, PRIVATA)).toBe(0);
  expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(0);
  p.stato.penalitaAttive = true;
  expect(p.elaboraEsito(SCARTO, PRIVATA)).toBe(0);
  expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(-5);
  p.stato.puntiTotali = 3;
  expect(p.elaboraEsito(SCARTO, COMPETITIVA)).toBe(-3);
});

test('missione premiata una sola volta, scelta corretta vale 10', () => {
  const p = new ProfiloGamification(statoProfiloIniziale());
  expect(p.completaMissione('https-1')).toBe(20);
  expect(p.completaMissione('https-1')).toBe(0);
  expect(p.premiaSceltaCorretta()).toBe(10);
});

test('streak per giorni di calendario, anche al cambio d’ora', () => {
  const s = new ProfiloGamification(statoProfiloIniziale());
  s.aggiornaStreak(new Date(2026, 9, 24, 23, 59));
  s.aggiornaStreak(new Date(2026, 9, 25, 0, 1));
  s.aggiornaStreak(new Date(2026, 9, 25, 23, 0));
  s.aggiornaStreak(new Date(2026, 9, 26, 1, 0));
  expect(s.stato.streakGiorni).toBe(3);
  expect(s.streakCorrente(new Date(2026, 9, 27))).toBe(3);
  expect(s.streakCorrente(new Date(2026, 9, 28))).toBe(0);
  s.aggiornaStreak(new Date(2026, 9, 29));
  expect(s.stato.streakGiorni).toBe(1);
});

test('lo scarto non alimenta la streak', () => {
  const p = new ProfiloGamification(statoProfiloIniziale());
  p.elaboraEsito(SCARTO, PRIVATA);
  expect(p.stato.streakGiorni).toBe(0);
});

test('i badge sbloccati restano acquisiti', () => {
  const p = new ProfiloGamification(statoProfiloIniziale());
  p.stato.puntiTotali = 100;
  expect(p.verificaBadge().map((b) => b.codice)).toEqual(['PRIMA_AZIONE', 'PUNTI_100']);
  p.stato.puntiTotali = 0;
  expect(p.verificaBadge().map((b) => b.codice)).toEqual(['PRIMA_AZIONE', 'PUNTI_100']);
});
