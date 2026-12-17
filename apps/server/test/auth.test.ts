import { PASSWORD, ambiente } from './supporto';

const email = 'prova@esempio.it';

test('registrazione: richiede l’età, non rivela le email esistenti', async () => {
  const a = await ambiente();
  expect((await a.post('/api/registrazione', { email, password: PASSWORD, pseudonimo: 'volpe' })).statusCode).toBe(400);
  expect((await a.post('/api/registrazione', { email, password: 'corta', pseudonimo: 'volpe', etaMinima: true })).statusCode).toBe(400);
  const prima = await a.registra();
  const seconda = await a.registra(email, 'lupo');
  expect(prima.statusCode).toBe(201);
  expect([seconda.statusCode, seconda.body]).toEqual([prima.statusCode, prima.body]);
  expect((await a.registra('altra@esempio.it', 'VOLPE')).statusCode).toBe(409);
});

test('accesso solo dopo la verifica, con cookie HttpOnly', async () => {
  const a = await ambiente();
  await a.registra();
  expect((await a.post('/api/accesso', { email, password: PASSWORD })).statusCode).toBe(403);
  expect((await a.post('/api/verifica', { token: a.tokenDaPosta() })).statusCode).toBe(204);
  const r = await a.post('/api/accesso', { email, password: PASSWORD });
  expect(r.statusCode).toBe(200);
  expect(r.cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Strict' });
  const me = await a.app.inject({ url: '/api/me', headers: { cookie: `${r.cookies[0]!.name}=${r.cookies[0]!.value}` } });
  expect(me.json()).toMatchObject({ email, pseudonimo: 'volpe' });
});

test('password errata ed email inesistente danno la stessa risposta', async () => {
  const a = await ambiente();
  await a.entra();
  const x = await a.post('/api/accesso', { email, password: 'sbagliata-davvero' });
  const y = await a.post('/api/accesso', { email: 'nessuno@esempio.it', password: PASSWORD });
  expect([x.statusCode, x.body]).toEqual([401, y.body]);
  expect(y.statusCode).toBe(401);
});

test('recupero: token monouso, vecchie sessioni invalidate', async () => {
  const a = await ambiente();
  const sessione = await a.entra();
  expect((await a.post('/api/recupero', { email: 'nessuno@esempio.it' })).statusCode).toBe(202);
  expect((await a.post('/api/recupero', { email })).statusCode).toBe(202);
  const token = a.tokenDaPosta();
  expect((await a.post('/api/reimposta', { token, password: 'nuova-password-lunga' })).statusCode).toBe(204);
  expect((await a.post('/api/reimposta', { token, password: 'altra-password-lunga' })).statusCode).toBe(400);
  expect((await a.app.inject({ url: '/api/me', headers: sessione })).statusCode).toBe(401);
  expect((await a.post('/api/accesso', { email, password: 'nuova-password-lunga' })).statusCode).toBe(200);
});

test('token e sessioni scadono', async () => {
  const a = await ambiente();
  const sessione = await a.entra();
  await a.post('/api/recupero', { email });
  const token = a.tokenDaPosta();
  a.orologio.ora = new Date('2027-02-01T00:00:00Z');
  expect((await a.post('/api/reimposta', { token, password: 'nuova-password-lunga' })).statusCode).toBe(400);
  expect((await a.app.inject({ url: '/api/me', headers: sessione })).statusCode).toBe(401);
});

test('limite ai tentativi, origine estranea rifiutata, password mai in chiaro', async () => {
  const a = await ambiente();
  await a.registra();
  expect(JSON.stringify(a.db.prepare('SELECT * FROM utenti').all())).not.toContain(PASSWORD);
  expect((await a.post('/api/uscita', {}, { origin: 'https://cattivo.example' })).statusCode).toBe(403);
  let ultimo = 0;
  for (let i = 0; i < 11; i++) ultimo = (await a.post('/api/accesso', { email, password: 'sbagliata-davvero' })).statusCode;
  expect(ultimo).toBe(429);
});

const sbagliato = (a: Awaited<ReturnType<typeof ambiente>>, chi: string, ip: string) =>
  a.post('/api/accesso', { email: chi, password: 'sbagliata-davvero' }, { 'x-forwarded-for': ip });

test('dietro proxy l’IP dichiarato dal client non aggira il limite', async () => {
  const a = await ambiente({ dietroProxy: true });
  let ultimo = 0;
  for (let i = 0; i < 11; i++) ultimo = (await sbagliato(a, `u${i}@esempio.it`, `10.0.0.${i}, 203.0.113.7`)).statusCode;
  expect(ultimo).toBe(429);
});

test('i tentativi di un estraneo non chiudono fuori il titolare', async () => {
  const a = await ambiente({ dietroProxy: true });
  await a.entra();
  let ultimo = 0;
  for (let i = 0; i < 11; i++) ultimo = (await sbagliato(a, email, '203.0.113.7')).statusCode;
  expect(ultimo).toBe(429);
  const titolare = await a.post('/api/accesso', { email, password: PASSWORD }, { 'x-forwarded-for': '198.51.100.4' });
  expect(titolare.statusCode).toBe(200);
});

test('tentativi simultanei da molti indirizzi: tetto per account', { timeout: 60_000 }, async () => {
  const a = await ambiente({ dietroProxy: true });
  const esiti = await Promise.all(Array.from({ length: 110 }, (_, i) => sbagliato(a, email, `203.0.113.${i}`)));
  expect(esiti.filter((r) => r.statusCode === 401)).toHaveLength(100);
  a.orologio.ora = new Date('2026-12-16T11:00:00Z');
  expect((await sbagliato(a, email, '198.51.100.99')).statusCode).toBe(401);
});
