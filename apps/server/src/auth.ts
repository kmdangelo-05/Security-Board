import { argon2, createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Mailer } from './mail';

export interface Contesto {
  db: DatabaseSync;
  mail: Mailer;
  ora: () => Date;
  appOrigin: string;
  produzione: boolean;
}

export interface UtenteServer {
  id: string;
  email: string;
  pseudonimo: string;
}

const ORA_MS = 3_600_000;
const DURATA_SESSIONE = 30 * 24 * ORA_MS;
const COOKIE = 'sb_sessione';

export const impronta = (t: string) => createHash('sha256').update(t).digest('hex');
export const nuovoToken = () => randomBytes(32).toString('base64url');

function derivata(password: string, nonce: Buffer): Promise<Buffer> {
  const parametri = { message: password, nonce, parallelism: 1, tagLength: 32, memory: 65536, passes: 3 };
  return new Promise((ok, ko) => argon2('argon2id', parametri, (e, chiave) => (e ? ko(e) : ok(chiave))));
}

async function cifraPassword(password: string): Promise<string> {
  const sale = randomBytes(16);
  return `${sale.toString('base64')}:${(await derivata(password, sale)).toString('base64')}`;
}

export async function passwordCorretta(password: string, salvata: string): Promise<boolean> {
  const [sale, attesa] = salvata.split(':').map((p) => Buffer.from(p, 'base64')) as [Buffer, Buffer];
  return timingSafeEqual(await derivata(password, sale), attesa);
}

/** Restituisce l'utente della sessione, oppure risponde 401 e restituisce null. */
export function richiediSessione(c: Contesto, req: FastifyRequest, risposta: FastifyReply): UtenteServer | null {
  const t = req.cookies[COOKIE];
  const utente = t
    ? (c.db
        .prepare(
          'SELECT u.id, u.email, u.pseudonimo FROM sessioni s JOIN utenti u ON u.id = s.utente WHERE s.hash = ? AND s.scade > ?',
        )
        .get(impronta(t), c.ora().getTime()) as UtenteServer | undefined)
    : undefined;
  if (!utente) void risposta.code(401).send({ messaggio: 'Accedi per continuare.' });
  return utente ?? null;
}

const email = z.email().max(200).transform((e) => e.toLowerCase());
const password = z.string().min(10).max(128);
const limitata = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

export function rotteAccesso(app: FastifyInstance, c: Contesto): void {
  const { db } = c;
  const creaToken = (utente: string, tipo: 'verifica' | 'recupero') => {
    const t = nuovoToken();
    const durata = tipo === 'recupero' ? ORA_MS : 24 * ORA_MS;
    db.prepare('INSERT INTO token VALUES (?, ?, ?, ?)').run(impronta(t), utente, tipo, c.ora().getTime() + durata);
    return t;
  };
  /** Token monouso: viene cancellato anche se scaduto. */
  const consumaToken = (t: string, tipo: string): string | undefined => {
    const riga = db.prepare('DELETE FROM token WHERE hash = ? AND tipo = ? RETURNING utente, scade').get(impronta(t), tipo) as
      | { utente: string; scade: number }
      | undefined;
    return riga && riga.scade > c.ora().getTime() ? riga.utente : undefined;
  };
  const invia = (a: string, oggetto: string, testo: string) =>
    c.mail.invia(a, oggetto, testo).catch((e) => app.log.error(e, 'invio email fallito'));

  app.post('/api/registrazione', limitata, async (req, risposta) => {
    const d = z
      .strictObject({
        email,
        password,
        pseudonimo: z.string().regex(/^[A-Za-z0-9_]{3,20}$/),
        etaMinima: z.literal(true),
      })
      .parse(req.body);
    if (db.prepare('SELECT 1 FROM utenti WHERE pseudonimo = ?').get(d.pseudonimo))
      return risposta.code(409).send({ messaggio: 'Pseudonimo già in uso.' });
    const hash = await cifraPassword(d.password); // sempre, per non rivelare le email dal tempo di risposta
    if (db.prepare('SELECT 1 FROM utenti WHERE email = ?').get(d.email)) {
      await invia(d.email, 'Security Board: hai già un account', `Se hai dimenticato la password: ${c.appOrigin}/recupero`);
    } else {
      const id = randomUUID();
      db.prepare('INSERT INTO utenti (id, email, password, pseudonimo, creato) VALUES (?, ?, ?, ?, ?)').run(
        id, d.email, hash, d.pseudonimo, c.ora().toISOString(),
      );
      await invia(d.email, 'Security Board: conferma la tua email', `${c.appOrigin}/verifica?token=${creaToken(id, 'verifica')}`);
    }
    return risposta.code(201).send({ messaggio: 'Controlla la tua email per confermare l’account.' });
  });

  app.post('/api/verifica', limitata, async (req, risposta) => {
    const { token } = z.strictObject({ token: z.string().max(100) }).parse(req.body);
    const utente = consumaToken(token, 'verifica');
    if (!utente) return risposta.code(400).send({ messaggio: 'Link non valido o scaduto.' });
    db.prepare('UPDATE utenti SET verificato = 1 WHERE id = ?').run(utente);
    return risposta.code(204).send();
  });

  // tentativi in 15 minuti: stretti per email+indirizzo (un estraneo non blocca il titolare),
  // larghi per account (contro chi prova password da molti indirizzi)
  const tentativi = new Map<string, { n: number; finoA: number }>();
  /** Registra il tentativo prima di ogni attesa, così le richieste simultanee non sfuggono al conteggio. */
  const consuma = (chiave: string, massimo: number) => {
    const adesso = c.ora().getTime();
    if (tentativi.size > 10_000) for (const [k, v] of tentativi) if (v.finoA <= adesso) tentativi.delete(k);
    let v = tentativi.get(chiave);
    if (!v || v.finoA <= adesso) tentativi.set(chiave, (v = { n: 0, finoA: adesso + 15 * 60_000 }));
    return ++v.n <= massimo;
  };

  let fittizio: Promise<string> | undefined;
  app.post('/api/accesso', limitata, async (req, risposta) => {
    const d = z.strictObject({ email, password: z.string().max(128) }).parse(req.body);
    const coppia = `${d.email} ${req.ip}`;
    if (!consuma(coppia, 10) || !consuma(d.email, 100))
      return risposta.code(429).send({ messaggio: 'Troppi tentativi, riprova tra qualche minuto.' });
    const u = db.prepare('SELECT id, password, verificato, pseudonimo FROM utenti WHERE email = ?').get(d.email) as
      | { id: string; password: string; verificato: number; pseudonimo: string }
      | undefined;
    const valida = await passwordCorretta(d.password, u?.password ?? (await (fittizio ??= cifraPassword(nuovoToken()))));
    if (!u || !valida) return risposta.code(401).send({ messaggio: 'Email o password non corretti.' });
    tentativi.delete(coppia);
    tentativi.delete(d.email);
    if (!u.verificato) return risposta.code(403).send({ messaggio: 'Conferma prima la tua email.' });
    const t = nuovoToken();
    db.prepare('INSERT INTO sessioni VALUES (?, ?, ?)').run(impronta(t), u.id, c.ora().getTime() + DURATA_SESSIONE);
    return risposta
      .setCookie(COOKIE, t, { path: '/', httpOnly: true, sameSite: 'strict', secure: c.produzione, maxAge: DURATA_SESSIONE / 1000 })
      .send({ id: u.id, email: d.email, pseudonimo: u.pseudonimo });
  });

  app.post('/api/uscita', async (req, risposta) => {
    const t = req.cookies[COOKIE];
    if (t) db.prepare('DELETE FROM sessioni WHERE hash = ?').run(impronta(t));
    return risposta.clearCookie(COOKIE, { path: '/' }).code(204).send();
  });

  app.get('/api/me', async (req, risposta) => richiediSessione(c, req, risposta) ?? risposta);

  app.post('/api/recupero', limitata, async (req, risposta) => {
    const d = z.strictObject({ email }).parse(req.body);
    const u = db.prepare('SELECT id FROM utenti WHERE email = ?').get(d.email) as { id: string } | undefined;
    if (u) await invia(d.email, 'Security Board: nuova password', `${c.appOrigin}/reimposta?token=${creaToken(u.id, 'recupero')}`);
    return risposta.code(202).send({ messaggio: 'Se l’email è registrata, riceverai un link.' });
  });

  app.post('/api/reimposta', limitata, async (req, risposta) => {
    const d = z.strictObject({ token: z.string().max(100), password }).parse(req.body);
    const utente = consumaToken(d.token, 'recupero');
    if (!utente) return risposta.code(400).send({ messaggio: 'Link non valido o scaduto.' });
    // chi ha ricevuto il link controlla l'email: l'account risulta anche verificato
    db.prepare('UPDATE utenti SET password = ?, verificato = 1 WHERE id = ?').run(await cifraPassword(d.password), utente);
    db.prepare('DELETE FROM sessioni WHERE utente = ?').run(utente);
    db.prepare('DELETE FROM sync_token WHERE utente = ?').run(utente);
    return risposta.code(204).send();
  });
}
