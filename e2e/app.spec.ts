import { expect, test, type Page } from '@playwright/test';
import { APP, avviaAmbiente, pagina, posta, richieste, riquadro, type Ambiente } from './supporto';

let ambiente: Ambiente;
let app: Page;

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => {
  test.setTimeout(180_000);
  ambiente = await avviaAmbiente();
  app = await ambiente.browser.newPage();
});
test.afterAll(async () => ambiente?.chiudi());

/** Apre una pagina di prova partendo da una pagina a cui poter tornare. */
async function visita(url: string, atteso: RegExp) {
  const p = await ambiente.browser.newPage();
  await p.goto(pagina('127.0.0.1'));
  await p.goto(url);
  const r = await riquadro(p);
  await expect.poll(() => r.messaggio()).toMatch(atteso);
  return { p, r };
}

test('registrazione, verifica e accesso collegano l’estensione', async () => {
  await app.goto(`${APP}/registrazione`);
  await app.getByLabel('Email').fill('prova@esempio.it');
  await app.getByLabel('Pseudonimo').fill('volpe');
  await app.getByLabel(/^Password/).fill('una-password-lunga');
  await app.getByLabel('Ho almeno 14 anni').check();
  await app.getByRole('button', { name: 'Crea account' }).click();
  await expect.poll(() => posta).toMatch(/verifica\?token=/);

  await app.goto(`${APP}/verifica?token=${/verifica\?token=([\w-]+)/.exec(posta)![1]}`);
  await app.getByRole('button', { name: 'Conferma' }).click();
  await expect(app.getByRole('status')).toContainText('Email confermata');

  await app.goto(`${APP}/accesso`);
  await app.getByLabel('Email').fill('prova@esempio.it');
  await app.getByLabel('Password').fill('una-password-lunga');
  await app.getByRole('button', { name: 'Accedi' }).click();
  await expect(app.getByRole('heading', { name: 'La tua postura di sicurezza' })).toBeVisible();
  await expect(app.getByText('non ancora disponibile')).toBeVisible();
});

test('sito senza HTTPS: un clic sull’azione corretta', async () => {
  const { p, r } = await visita(pagina('sito.test'), /non cifrata/);
  await r.clic('AZIONE');
  // HTTPS non risponde: la pagina resta, lo dice e lascia scegliere
  await expect.poll(() => r.messaggio(), { timeout: 15_000 }).toMatch(/non ha HTTPS/);
  expect(p.url()).toBe(pagina('sito.test'));
  await r.clic('INDIETRO');
  await p.waitForURL(pagina('127.0.0.1'));
  await p.close();
});

test('phishing: la pagina viene lasciata', async () => {
  const { p, r } = await visita(pagina('paypal-accesso.test', '/truffa'), /Possibile truffa/);
  await r.clic('AZIONE');
  await p.waitForURL(pagina('127.0.0.1'));
  await p.close();
});

test('sito segnalato: avviso e uscita', async () => {
  const { p, r } = await visita(pagina('malevolo.test'), /segnalato come pericoloso/);
  await r.clic('AZIONE');
  await p.waitForURL(pagina('127.0.0.1'));
  await p.close();
});

test('cookie: dopo «Accetta tutto» si cancellano i traccianti', async () => {
  const nomi = async () => (await ambiente.browser.cookies(pagina('127.0.0.1'))).map((c) => c.name);
  const p = await ambiente.browser.newPage();
  await p.goto(pagina('127.0.0.1', '/cookie'));
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Accetta tutto' }).click();
  const r = await riquadro(p);
  await expect.poll(() => r.messaggio(), { timeout: 10_000 }).toContain('può seguirti');
  expect(await nomi()).toContain('_ga');
  await r.clic('AZIONE');
  await expect.poll(nomi).not.toContain('_ga');
  await p.close();
});

test('dashboard, missione, modalità competitiva, condivisione e classifica', async () => {
  await app.goto(APP);
  await expect(app.getByText('su 100')).toBeVisible();
  await expect(app.getByRole('img', { name: /Tempo per reagire/ })).toBeVisible();
  await app.screenshot({ path: 'test-results/dashboard.png', fullPage: true });

  await app.getByRole('link', { name: 'Missioni' }).click();
  await app.getByRole('button', { name: 'Il lucchetto', exact: true }).click();
  const gruppi = app.getByRole('group');
  await gruppi.nth(0).getByRole('radio').nth(0).check();
  await gruppi.nth(1).getByRole('radio').nth(1).check();
  await app.getByRole('button', { name: 'Controlla le risposte' }).click();
  await expect(app.getByRole('status')).toContainText('Ben fatto!');

  await app.getByRole('link', { name: 'Impostazioni' }).click();
  // i controlli riflettono lo stato dell'estensione: cambiano dopo la sua risposta
  await app.getByLabel(/^Competitiva/).click();
  await expect(app.getByLabel(/^Competitiva/)).toBeChecked();
  await expect(app.getByRole('link', { name: 'Classifica' })).toBeVisible();
  await app.getByLabel(/Condividi punteggio/).click();
  await expect(app.getByLabel(/Condividi punteggio/)).toBeChecked();
  await expect.poll(() => richieste.some((r) => r.startsWith('POST /api/sync ')), { timeout: 10_000 }).toBe(true);

  await app.getByRole('link', { name: 'Classifica' }).click();
  await expect(app.getByRole('cell', { name: 'volpe' })).toBeVisible();
});

test('privacy: al server non arrivano indirizzi né testo delle pagine', async () => {
  expect(richieste.length).toBeGreaterThan(5);
  expect(richieste.join('\n')).not.toMatch(/\.test\b|paypal|malevolo|SEGRETO-DELLA-PAGINA/);
});

test('prestazioni: analisi di 5000 elementi entro 50 ms', async () => {
  const p = await ambiente.browser.newPage();
  await p.goto(pagina('127.0.0.1', '/grande'));
  const durata = () => p.evaluate(() => performance.getEntriesByName('sb-analisi')[0]?.duration ?? null);
  await expect.poll(durata).not.toBeNull();
  const ms = (await durata())!;
  console.log(`analisi: ${ms.toFixed(1)} ms`);
  expect(ms).toBeLessThan(50);
  await p.close();
});
