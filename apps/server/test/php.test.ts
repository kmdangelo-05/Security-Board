// Il server PHP di produzione (apps/server-php), provato davvero con PHP e MySQL. Si salta se mancano.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

const cerca = (nome: string) => {
  const eseguibile = process.platform === 'win32' ? `${nome}.exe` : nome;
  return [...(process.env.PATH ?? '').split(delimiter), '/opt/homebrew/opt/mysql@8.4/bin', '/opt/homebrew/opt/mysql/bin']
    .map((c) => join(c, eseguibile))
    .find((p) => existsSync(p));
};
const [php, mysqld, mysql] = ['php', 'mysqld', 'mysql'].map(cerca);

const ORIGINE = 'http://127.0.0.1:4790';
const PASSWORD = 'una-password-lunga';
let cartella: string;
const processi: ChildProcess[] = [];

async function attendi(prova: () => unknown) {
  for (let i = 0; ; i++) {
    try {
      return await prova();
    } catch (e) {
      if (i > 150) throw e;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
}

async function chiama(metodo: string, url: string, corpo?: object, intestazioni: Record<string, string> = {}) {
  const r = await fetch(ORIGINE + url, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...intestazioni },
    ...(corpo && { body: JSON.stringify(corpo) }),
  });
  const testo = await r.text();
  return { stato: r.status, cookie: r.headers.get('set-cookie') ?? '', testo, dati: /^[[{]/.test(testo) ? JSON.parse(testo) : null };
}
const post = (url: string, corpo: object = {}, intestazioni?: Record<string, string>) => chiama('POST', url, corpo, intestazioni);
const tokenDaPosta = () => [...readFileSync(join(cartella, 'posta.txt'), 'utf8').matchAll(/token=([\w-]+)/g)].at(-1)![1]!;

async function entra(email: string, pseudonimo: string) {
  expect((await post('/api/registrazione', { email, password: PASSWORD, pseudonimo, etaMinima: true })).stato).toBe(201);
  expect((await post('/api/accesso', { email, password: PASSWORD })).stato).toBe(403); // non ancora confermata
  expect((await post('/api/verifica', { token: tokenDaPosta() })).stato).toBe(204);
  const r = await post('/api/accesso', { email, password: PASSWORD });
  expect(r.cookie).toMatch(/HttpOnly.*SameSite=Strict/i);
  return { cookie: r.cookie.split(';')[0]! };
}

describe.skipIf(!php || !mysqld || !mysql)('server PHP su MySQL', () => {
  beforeAll(async () => {
    cartella = mkdtempSync(join(tmpdir(), 'sb-'));
    const dati = join(cartella, 'db');
    const presa = join(cartella, 's');
    execFileSync(mysqld!, ['--no-defaults', '--initialize-insecure', `--datadir=${dati}`], { stdio: 'ignore' });
    processi.push(spawn(mysqld!, ['--no-defaults', `--datadir=${dati}`, `--socket=${presa}`, '--skip-networking', '--mysqlx=OFF'], { stdio: 'ignore' }));
    await attendi(() => execFileSync(mysql!, ['-uroot', `--socket=${presa}`, '-e', 'CREATE DATABASE sb'], { stdio: 'pipe' }));

    const sito = join(cartella, 'sito');
    cpSync('apps/server-php/public', sito, { recursive: true });
    writeFileSync(
      join(sito, 'app/config.php'),
      `<?php return ['app_origin' => '${ORIGINE}', 'db_dsn' => 'mysql:unix_socket=${presa};dbname=sb;charset=utf8mb4',
        'db_utente' => 'root', 'db_password' => '', 'mittente' => 'a@b.test', 'posta_file' => '${join(cartella, 'posta.txt')}'];`,
    );
    processi.push(spawn(php!, ['-S', '127.0.0.1:4790', '-t', sito, join(sito, 'api.php')], { stdio: 'ignore' }));
    await attendi(() => fetch(`${ORIGINE}/api/me`));
  }, 120_000);

  afterAll(async () => {
    await Promise.all(processi.map((p) => new Promise((ok) => (p.once('exit', ok), p.kill()))));
    if (cartella) rmSync(cartella, { recursive: true, force: true });
  }, 60_000);

  test('accesso, classifica, tetto, revoca, cancellazione', async () => {
    const volpe = await entra('volpe@esempio.it', 'volpe');
    const gufo = await entra('gufo@esempio.it', 'gufo');
    expect((await chiama('GET', '/api/me', undefined, volpe)).dati).toMatchObject({ pseudonimo: 'volpe' });
    expect((await chiama('GET', '/api/classifica')).stato).toBe(401);

    const payload = {
      punti: 100,
      streak: 2,
      competitiva: true,
      settimane: [{ settimana: '2026-W51', mtvdMedioSec: 2.5, mdaMedioSec: null, tassoRecidiva: 0.1, n: 3 }],
    };
    const tokenDi = async (s: Record<string, string>) => (await post('/api/sync/token', {}, s)).dati.token as string;
    const tv = await tokenDi(volpe);
    const tg = await tokenDi(gufo);
    const sync = async (token: string, p: object) =>
      (await post('/api/sync', p, { authorization: `Bearer ${token}`, origin: 'chrome-extension://abc' })).stato;

    expect(await sync('inventato', payload)).toBe(401);
    expect(await sync(tv, { ...payload, url: 'https://x.it' })).toBe(400);
    expect(await sync(tv, { ...payload, punti: 20_000 })).toBe(422);
    expect(await sync(tv, payload)).toBe(204);
    expect(await sync(tg, { ...payload, punti: 300 })).toBe(204);
    expect(await sync(tv, { ...payload, punti: 5000 })).toBe(422);
    const classifica = async () => (await chiama('GET', '/api/classifica', undefined, volpe)).dati;
    expect(await classifica()).toEqual([
      { pseudonimo: 'gufo', punti: 300, streak: 2 },
      { pseudonimo: 'volpe', punti: 100, streak: 2 },
    ]);
    expect(await sync(tg, { ...payload, competitiva: false })).toBe(204);
    expect(await classifica()).toEqual([{ pseudonimo: 'volpe', punti: 100, streak: 2 }]);

    const esportato = (await chiama('GET', '/api/account/esporta', undefined, volpe)).testo;
    expect(esportato).toContain('2026-W51');
    expect(esportato).not.toMatch(/password|hash/);

    expect((await post('/api/sync/revoca', {}, volpe)).stato).toBe(204);
    expect(await sync(tv, payload)).toBe(401);
    expect(await classifica()).toEqual([]);
    expect((await post('/api/account/cancella', { password: 'sbagliata-davvero' }, volpe)).stato).toBe(401);
    expect((await post('/api/account/cancella', { password: PASSWORD }, volpe)).stato).toBe(204);
    expect((await chiama('GET', '/api/me', undefined, volpe)).stato).toBe(401);
  });

  test('recupero password, origine estranea, dati non validi, tentativi limitati, file riservati', async () => {
    expect((await post('/api/recupero', { email: 'gufo@esempio.it' })).stato).toBe(202);
    const nuova = 'altra-password-lunga';
    const token = tokenDaPosta();
    expect((await post('/api/reimposta', { token, password: nuova })).stato).toBe(204);
    expect((await post('/api/reimposta', { token, password: nuova })).stato).toBe(400); // monouso
    expect((await post('/api/accesso', { email: 'gufo@esempio.it', password: nuova })).stato).toBe(200);
    expect((await post('/api/uscita', {}, { origin: 'https://cattivo.test' })).stato).toBe(403);
    expect((await post('/api/registrazione', { email: 'no' })).stato).toBe(400);
    expect((await chiama('GET', '/app/config.php')).stato).toBe(403);
    const stati = [];
    for (let i = 0; i < 12; i++) stati.push((await post('/api/accesso', { email: 'x@esempio.it', password: 'errata-errata' })).stato);
    expect(stati).toContain(401);
    expect(stati.at(-1)).toBe(429);
  });
});
