import { existsSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import statici from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { rotteAccount } from './account';
import { rotteAccesso, type Contesto } from './auth';
import type { Mailer } from './mail';
import { rotteSync } from './sync';

export interface OpzioniApp {
  db: DatabaseSync;
  mail: Mailer;
  ora?: () => Date;
  appOrigin: string;
  produzione?: boolean;
  dietroProxy?: boolean;
  /** Cartella della web app compilata, servita in produzione. */
  cartellaWeb?: string;
}

export async function creaApp(o: OpzioniApp): Promise<FastifyInstance> {
  const contesto: Contesto = { ora: () => new Date(), produzione: false, ...o };
  // ci si fida di un solo salto: il proxy davanti al server, mai di ciò che dichiara il client
  const unSoloProxy = (_indirizzo: string, salto: number) => salto < 1;
  const app = Fastify({ bodyLimit: 16_384, trustProxy: o.dietroProxy ? unSoloProxy : false });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });

  // difesa CSRF: le richieste che modificano devono venire dalla web app
  app.addHook('onRequest', async (req, risposta) => {
    const daEstensione = req.method === 'POST' && req.url === '/api/sync'; // autenticata con token, non con cookie
    const origine = req.headers.origin;
    if (req.method !== 'GET' && req.method !== 'HEAD' && !daEstensione && origine && origine !== o.appOrigin)
      return risposta.code(403).send({ messaggio: 'Origine non consentita.' });
  });

  app.addHook('onSend', async (_req, risposta) => {
    risposta.headers({
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
  });

  app.setErrorHandler((errore, req, risposta) => {
    if (errore instanceof z.ZodError) return risposta.code(400).send({ messaggio: 'Dati non validi.' });
    const stato = (errore as { statusCode?: number }).statusCode ?? 500;
    if (stato === 429) return risposta.code(429).send({ messaggio: 'Troppi tentativi, riprova tra un minuto.' });
    if (stato >= 500) console.error(errore);
    return risposta.code(stato).send({ messaggio: stato < 500 ? 'Richiesta non valida.' : 'Errore del server.' });
  });

  rotteAccesso(app, contesto);
  rotteSync(app, contesto);
  rotteAccount(app, contesto);

  if (o.cartellaWeb && existsSync(o.cartellaWeb)) {
    await app.register(statici, { root: o.cartellaWeb });
    app.setNotFoundHandler((req, risposta) =>
      req.method === 'GET' && !req.url.startsWith('/api/')
        ? risposta.sendFile('index.html')
        : risposta.code(404).send({ messaggio: 'Non trovato.' }),
    );
  }
  return app;
}
