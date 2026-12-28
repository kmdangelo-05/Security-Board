// Avviato senza finestre da «Avvia Security Board»: accende il server, se serve, e apre Chrome.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const ORIGINE = 'http://localhost:4747';
// fuori dalla cartella del programma: sostituendola, account e punti restano
const dati = join(process.env.LOCALAPPDATA ?? homedir(), 'SecurityBoard');
mkdirSync(dati, { recursive: true });
process.on('uncaughtException', (e) => {
  appendFileSync(join(dati, 'errore.log'), `${new Date().toISOString()} ${e.stack}\n`);
  process.exit(1);
});

if (!(await fetch(ORIGINE).then(() => true, () => false))) {
  Object.assign(process.env, {
    PORT: '4747',
    APP_ORIGIN: ORIGINE,
    WEB_DIR: join(import.meta.dirname, 'web'),
    DB_PATH: join(dati, 'security-board.db'),
    APRI_LINK: '1',
  });
  await import('./server.mjs');
  writeFileSync(join(dati, 'server.pid'), String(process.pid));
}

if (!process.env.SENZA_BROWSER) {
  const [comando, argomenti] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', 'chrome', ORIGINE]] : ['open', [ORIGINE]];
  spawn(comando, argomenti, { windowsHide: true, stdio: 'ignore' }).on('error', () => {});
}
