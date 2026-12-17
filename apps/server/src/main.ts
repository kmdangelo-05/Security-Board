import { creaApp } from './app';
import { apriDb } from './db';
import { creaMailer } from './mail';

const env = process.env;
const produzione = env.NODE_ENV === 'production';
if (produzione && !env.APP_ORIGIN) throw new Error('In produzione serve APP_ORIGIN');

const db = apriDb(env.DB_PATH ?? 'security-board.db');
const app = await creaApp({
  db,
  mail: creaMailer(env),
  appOrigin: env.APP_ORIGIN ?? 'http://localhost:5173',
  produzione,
  dietroProxy: env.DIETRO_PROXY === '1',
  cartellaWeb: env.WEB_DIR,
});

const pulisci = () => {
  for (const tabella of ['sessioni', 'token']) db.prepare(`DELETE FROM ${tabella} WHERE scade < ?`).run(Date.now());
};
pulisci();
setInterval(pulisci, 3_600_000).unref();

const porta = Number(env.PORT ?? 3000);
await app.listen({ port: porta, host: env.HOST ?? '127.0.0.1' });
console.log(`Server Security Board in ascolto sulla porta ${porta}`);
