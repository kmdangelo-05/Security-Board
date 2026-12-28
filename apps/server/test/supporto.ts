import { creaApp } from '../src/app';
import { apriDb } from '../src/db';

export const APP_ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'una-password-lunga';

export async function ambiente(extra: { dietroProxy?: boolean } = {}) {
  const posta: { a: string; testo: string }[] = [];
  const orologio = { ora: new Date('2026-12-16T10:00:00Z') };
  const db = apriDb(':memory:');
  const app = await creaApp({
    db,
    mail: { invia: async (a, _oggetto, testo) => void posta.push({ a, testo }) },
    ora: () => orologio.ora,
    appOrigin: APP_ORIGIN,
    ...extra,
  });
  const post = (url: string, payload: object = {}, headers: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url, payload, headers });
  const tokenDaPosta = () => /token=([\w-]+)/.exec(posta.at(-1)!.testo)![1]!;
  const registra = (email = 'prova@esempio.it', pseudonimo = 'volpe') =>
    post('/api/registrazione', { email, password: PASSWORD, pseudonimo, etaMinima: true });
  /** Registra, verifica e accede: restituisce l'intestazione cookie. */
  const entra = async (email = 'prova@esempio.it', pseudonimo = 'volpe') => {
    await registra(email, pseudonimo);
    await post('/api/verifica', { token: tokenDaPosta() });
    const r = await post('/api/accesso', { email, password: PASSWORD });
    const c = r.cookies[0]!;
    return { cookie: `${c.name}=${c.value}` };
  };
  return { app, db, posta, orologio, post, registra, entra, tokenDaPosta };
}
