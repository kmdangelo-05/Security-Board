import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { passwordCorretta, richiediSessione, type Contesto } from './auth';

export function rotteAccount(app: FastifyInstance, c: Contesto): void {
  const { db } = c;

  // diritto di accesso e portabilità (GDPR)
  app.get('/api/account/esporta', async (req, risposta) => {
    const u = richiediSessione(c, req, risposta);
    if (!u) return risposta;
    const { creato } = db.prepare('SELECT creato FROM utenti WHERE id = ?').get(u.id) as { creato: string };
    return {
      account: { email: u.email, pseudonimo: u.pseudonimo, creato },
      punteggio: db.prepare('SELECT punti, streak, competitiva FROM punteggi WHERE utente = ?').get(u.id) ?? null,
      profilo: (db.prepare('SELECT dati FROM profili WHERE utente = ?').get(u.id) as { dati: string } | undefined)?.dati ?? null,
      metriche: db.prepare('SELECT settimana, mtvd, mda, recidiva, n FROM metriche WHERE utente = ?').all(u.id),
    };
  });

  // diritto alla cancellazione: le tabelle collegate si svuotano a cascata
  app.post('/api/account/cancella', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, risposta) => {
    const u = richiediSessione(c, req, risposta);
    if (!u) return risposta;
    const { password } = z.strictObject({ password: z.string().max(128) }).parse(req.body);
    const riga = db.prepare('SELECT password FROM utenti WHERE id = ?').get(u.id) as { password: string };
    if (!(await passwordCorretta(password, riga.password))) return risposta.code(401).send({ messaggio: 'Password non corretta.' });
    db.prepare('DELETE FROM utenti WHERE id = ?').run(u.id);
    return risposta.clearCookie('sb_sessione', { path: '/' }).code(204).send();
  });
}
