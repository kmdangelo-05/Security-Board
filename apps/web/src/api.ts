export class ErroreApi extends Error {
  constructor(
    readonly stato: number,
    messaggio: string,
  ) {
    super(messaggio);
  }
}

export interface Utente {
  id: string;
  email: string;
  pseudonimo: string;
}

async function chiama<T>(metodo: string, url: string, corpo?: object): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      method: metodo,
      ...(corpo && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }),
    });
  } catch {
    throw new ErroreApi(0, 'Server non raggiungibile. Controlla la connessione e riprova.');
  }
  const testo = await r.text();
  const dati = testo ? JSON.parse(testo) : null;
  if (!r.ok) throw new ErroreApi(r.status, dati?.messaggio ?? 'Qualcosa è andato storto. Riprova.');
  return dati as T;
}

export const api = {
  registrazione: (d: { email: string; password: string; pseudonimo: string; etaMinima: boolean }) =>
    chiama<{ messaggio: string }>('POST', '/api/registrazione', d),
  verifica: (token: string) => chiama('POST', '/api/verifica', { token }),
  accesso: (d: { email: string; password: string }) => chiama<Utente>('POST', '/api/accesso', d),
  uscita: () => chiama('POST', '/api/uscita'),
  me: () => chiama<Utente>('GET', '/api/me'),
  recupero: (email: string) => chiama<{ messaggio: string }>('POST', '/api/recupero', { email }),
  reimposta: (token: string, password: string) => chiama('POST', '/api/reimposta', { token, password }),
  statoSync: () => chiama<{ attiva: boolean }>('GET', '/api/sync/stato'),
  creaTokenSync: () => chiama<{ token: string }>('POST', '/api/sync/token'),
  revocaSync: () => chiama('POST', '/api/sync/revoca'),
  classifica: () => chiama<{ pseudonimo: string; punti: number; streak: number }[]>('GET', '/api/classifica'),
  esporta: () => chiama<object>('GET', '/api/account/esporta'),
  cancella: (password: string) => chiama('POST', '/api/account/cancella', { password }),
};
