import { MinacciaRilevata, ModalitaEsperienza, TipoMinaccia, Utente } from '../src';

test('minaccia: tipo e identificativo univoco', () => {
  const m = new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3, 0);
  expect(m.getTipo()).toBe('PHISHING_DOM');
  expect(m.idMinaccia).not.toBe(new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3, 0).idMinaccia);
});

test('utente: parte in modalità privata, autentica e cambia modalità', async () => {
  const u = new Utente('u1', 'volpe', async (t) => t === 'ok');
  expect(u.modalita).toBe(ModalitaEsperienza.PRIVATA);
  expect(await u.autentica('ok')).toBe(true);
  expect(await u.autentica('no')).toBe(false);
  u.impostaModalita(ModalitaEsperienza.COMPETITIVA);
  expect(u.modalita).toBe(ModalitaEsperienza.COMPETITIVA);
});
