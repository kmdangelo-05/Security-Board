import { SyncPayload } from '@sb/core';
import type { FastifyInstance } from 'fastify';
import { impronta, nuovoToken, richiediSessione, type Contesto } from './auth';

const GIORNO_MS = 86_400_000;
const MASSIMO_INIZIALE = 10_000;
const MASSIMO_AL_GIORNO = 500;

interface Punteggio {
  rif_punti: number;
  rif_quando: number;
}

export function rotteSync(app: FastifyInstance, c: Contesto): void {
  const { db } = c;

  app.post('/api/sync/token', async (req, risposta) => {
    const u = richiediSessione(c, req, risposta);
    if (!u) return risposta;
    const token = nuovoToken();
    db.prepare('DELETE FROM sync_token WHERE utente = ?').run(u.id);
    db.prepare('INSERT INTO sync_token VALUES (?, ?)').run(impronta(token), u.id);
    return { token };
  });

  // revoca del consenso: si cancellano anche i dati già inviati
  app.post('/api/sync/revoca', async (req, risposta) => {
    const u = richiediSessione(c, req, risposta);
    if (!u) return risposta;
    for (const tabella of ['sync_token', 'punteggi', 'metriche', 'profili']) db.prepare(`DELETE FROM ${tabella} WHERE utente = ?`).run(u.id);
    return risposta.code(204).send();
  });

  app.get('/api/sync/stato', async (req, risposta) => {
    const u = richiediSessione(c, req, risposta);
    if (!u) return risposta;
    return { attiva: !!db.prepare('SELECT 1 FROM sync_token WHERE utente = ?').get(u.id) };
  });

  // l'estensione rilegge i progressi prima del primo invio; 204 se non c'è ancora nulla
  app.get('/api/sync', async (req, risposta) => {
    const token = /^Bearer ([\w-]+)$/.exec(req.headers.authorization ?? '')?.[1];
    const riga = token
      ? (db.prepare('SELECT utente FROM sync_token WHERE hash = ?').get(impronta(token)) as { utente: string } | undefined)
      : undefined;
    if (!riga) return risposta.code(401).send({ messaggio: 'Token non valido.' });
    const dati = db.prepare('SELECT punti, streak, competitiva FROM punteggi WHERE utente = ?').get(riga.utente) as
      | { punti: number; streak: number; competitiva: number }
      | undefined;
    if (!dati) return risposta.code(204).send();
    const profilo = db.prepare('SELECT dati FROM profili WHERE utente = ?').get(riga.utente) as { dati: string } | undefined;
    return { ...dati, competitiva: !!dati.competitiva, profilo: profilo ? JSON.parse(profilo.dati) : null };
  });

  app.post('/api/sync', async (req, risposta) => {
    const token = /^Bearer ([\w-]+)$/.exec(req.headers.authorization ?? '')?.[1];
    const riga = token
      ? (db.prepare('SELECT utente FROM sync_token WHERE hash = ?').get(impronta(token)) as { utente: string } | undefined)
      : undefined;
    if (!riga) return risposta.code(401).send({ messaggio: 'Token non valido.' });
    const d = SyncPayload.parse(req.body);

    const adesso = c.ora().getTime();
    const prima = db.prepare('SELECT rif_punti, rif_quando FROM punteggi WHERE utente = ?').get(riga.utente) as
      | Punteggio
      | undefined;
    // il tetto si misura da un riferimento che avanza solo dopo un giorno intero
    const trascorsi = prima ? Math.floor((adesso - prima.rif_quando) / GIORNO_MS) : 0;
    const tetto = prima ? prima.rif_punti + MASSIMO_AL_GIORNO * Math.max(1, trascorsi) : MASSIMO_INIZIALE;
    if (d.punti > tetto) return risposta.code(422).send({ messaggio: 'Punteggio non plausibile.' });
    const nuovoRiferimento = !prima || trascorsi >= 1;

    db.prepare('INSERT OR REPLACE INTO punteggi VALUES (?, ?, ?, ?, ?, ?)').run(
      riga.utente, d.punti, d.streak, d.competitiva ? 1 : 0,
      nuovoRiferimento ? d.punti : prima.rif_punti,
      nuovoRiferimento ? adesso : prima.rif_quando,
    );
    if (d.profilo) db.prepare('INSERT OR REPLACE INTO profili VALUES (?, ?)').run(riga.utente, JSON.stringify(d.profilo));
    const metrica = db.prepare('INSERT OR REPLACE INTO metriche VALUES (?, ?, ?, ?, ?, ?)');
    for (const s of d.settimane) metrica.run(riga.utente, s.settimana, s.mtvdMedioSec, s.mdaMedioSec, s.tassoRecidiva, s.n);
    return risposta.code(204).send();
  });

  app.get('/api/classifica', async (req, risposta) => {
    if (!richiediSessione(c, req, risposta)) return risposta;
    return db
      .prepare(
        `SELECT u.pseudonimo, p.punti, p.streak FROM punteggi p JOIN utenti u ON u.id = p.utente
         WHERE p.competitiva = 1 ORDER BY p.punti DESC, u.pseudonimo LIMIT 20`,
      )
      .all();
  });
}
