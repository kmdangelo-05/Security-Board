import { PASSWORD, ambiente } from './supporto';

const ok = {
  punti: 100,
  streak: 2,
  competitiva: true,
  settimane: [{ settimana: '2026-W51', mtvdMedioSec: 2, mdaMedioSec: 1, tassoRecidiva: 0.1, n: 3 }],
};

async function conToken() {
  const a = await ambiente();
  const sessione = await a.entra();
  const { token } = (await a.post('/api/sync/token', {}, sessione)).json();
  const put = (payload: object, t = token) =>
    a.app.inject({ method: 'POST', url: '/api/sync', payload, headers: { authorization: `Bearer ${t}`, origin: 'chrome-extension://abc' } });
  const classifica = async () => (await a.app.inject({ url: '/api/classifica', headers: sessione })).json();
  return { ...a, sessione, token, put, classifica };
}

test('accetta solo lo schema previsto', async () => {
  const a = await conToken();
  expect((await a.put({ ...ok, url: 'https://x.it' })).statusCode).toBe(400);
  expect((await a.put({ ...ok, settimane: [{ ...ok.settimane[0], url: 'x' }] })).statusCode).toBe(400);
  expect((await a.put(ok)).statusCode).toBe(204);
  expect((await a.put(ok, 'token-inventato')).statusCode).toBe(401);
});

test('tetto di plausibilità, anche con invii ripetuti', async () => {
  const a = await conToken();
  expect((await a.put({ ...ok, punti: 20_000 })).statusCode).toBe(422);
  expect((await a.put(ok)).statusCode).toBe(204);
  expect((await a.put({ ...ok, punti: 5000 })).statusCode).toBe(422);
  expect((await a.put({ ...ok, punti: 600 })).statusCode).toBe(204);
  expect((await a.put({ ...ok, punti: 700 })).statusCode).toBe(422);
  a.orologio.ora = new Date('2026-12-18T10:00:00Z');
  expect((await a.put({ ...ok, punti: 1100 })).statusCode).toBe(204);
});

test('classifica solo in competitiva; la revoca cancella le metriche', async () => {
  const a = await conToken();
  await a.put(ok);
  expect(await a.classifica()).toEqual([{ pseudonimo: 'volpe', punti: 100, streak: 2 }]);
  await a.put({ ...ok, competitiva: false });
  expect(await a.classifica()).toEqual([]);
  await a.app.inject({ method: 'POST', url: '/api/sync/revoca', headers: a.sessione });
  expect((await a.put(ok)).statusCode).toBe(401);
  expect(a.db.prepare('SELECT * FROM metriche').all()).toEqual([]);
});

test('esportazione senza segreti e cancellazione completa', async () => {
  const a = await conToken();
  await a.put(ok);
  const esportato = (await a.app.inject({ url: '/api/account/esporta', headers: a.sessione })).body;
  expect(esportato).toContain('2026-W51');
  expect(esportato).not.toContain(a.token);
  expect(esportato).not.toMatch(/password|hash/);
  const cancella = (password: string) => a.app.inject({ method: 'POST', url: '/api/account/cancella', payload: { password }, headers: a.sessione });
  expect((await cancella('sbagliata-davvero')).statusCode).toBe(401);
  expect((await cancella(PASSWORD)).statusCode).toBe(204);
  for (const tabella of ['utenti', 'sessioni', 'token', 'sync_token', 'punteggi', 'metriche']) {
    expect(a.db.prepare(`SELECT * FROM ${tabella}`).all()).toEqual([]);
  }
});
