import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, type Utente } from '../api';

function Cornice({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <main className="ingresso pagina">
      <img className="mascotte" src="/mascotte.png" alt="" width="180" height="180" />
      <p className="marchio">Security Board</p>
      <div className="card">
        <h1>{titolo}</h1>
        {children}
      </div>
      <p className="nota">
        <Link to="/privacy">Come trattiamo i tuoi dati</Link>
      </p>
    </main>
  );
}

/** In prova sul proprio computer il server non spedisce email: senza questa nota si resta in attesa. */
const NotaLocale = () =>
  ['localhost', '127.0.0.1'].includes(location.hostname) ? (
    <p className="suggerimento">
      {import.meta.env.VITE_LOCALE
        ? 'Nessuna email viene spedita: la pagina di conferma si apre da sola in una nuova scheda.'
        : 'Stai provando in locale: nessuna email viene spedita. Il link è nella finestra del server, quella con npm start.'}
    </p>
  ) : null;

/** Invio di un modulo con messaggio di esito o di errore. */
function useInvio(azione: (dati: FormData) => Promise<string | void>) {
  const [messaggio, setMessaggio] = useState('');
  const [inCorso, setInCorso] = useState(false);
  const invia = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    setInCorso(true);
    setMessaggio('');
    try {
      setMessaggio((await azione(new FormData(ev.currentTarget))) ?? '');
    } catch (e) {
      setMessaggio((e as Error).message);
    } finally {
      setInCorso(false);
    }
  };
  return { messaggio, inCorso, invia };
}

const Campo = ({ nome, etichetta, tipo = 'text', minimo }: { nome: string; etichetta: string; tipo?: string; minimo?: number }) => (
  <label className="campo">
    {etichetta}
    <input name={nome} type={tipo} required minLength={minimo} />
  </label>
);

export function Accesso({ entrato }: { entrato: (u: Utente) => void }) {
  const naviga = useNavigate();
  const { messaggio, inCorso, invia } = useInvio(async (d) => {
    entrato(await api.accesso({ email: String(d.get('email')), password: String(d.get('password')) }));
    naviga('/');
  });
  return (
    <Cornice titolo="Accedi">
      <form onSubmit={invia}>
        <Campo nome="email" etichetta="Email" tipo="email" />
        <Campo nome="password" etichetta="Password" tipo="password" />
        <p role="alert">{messaggio}</p>
        <button disabled={inCorso}>Accedi</button>
      </form>
      <p>
        <Link to="/registrazione">Crea un account</Link>
      </p>
      <p>
        <Link to="/recupero">Password dimenticata</Link>
      </p>
    </Cornice>
  );
}

export function Registrazione() {
  const [inviata, setInviata] = useState(false);
  const { messaggio, inCorso, invia } = useInvio(async (d) => {
    if (!d.get('eta')) return 'Devi avere almeno 14 anni per creare un account. Spunta la casella se è così.';
    const r = await api.registrazione({
      email: String(d.get('email')),
      password: String(d.get('password')),
      pseudonimo: String(d.get('pseudonimo')),
      etaMinima: true,
    });
    setInviata(true);
    return r.messaggio;
  });
  return (
    <Cornice titolo="Crea un account">
      <form onSubmit={invia}>
        <Campo nome="email" etichetta="Email" tipo="email" />
        <Campo nome="pseudonimo" etichetta="Pseudonimo" minimo={3} />
        <Campo nome="password" etichetta="Password (almeno 10 caratteri)" tipo="password" minimo={10} />
        <label className="spunta">
          <input type="checkbox" name="eta" /> Ho almeno 14 anni
        </label>
        <p role="alert">{messaggio}</p>
        <button disabled={inCorso}>Crea account</button>
      </form>
      {inviata && <NotaLocale />}
      <p>
        <Link to="/accesso">Ho già un account</Link>
      </p>
    </Cornice>
  );
}

export function Verifica() {
  const [parametri] = useSearchParams();
  const [esito, setEsito] = useState('');
  // il token è monouso: la conferma parte solo con un clic, non al caricamento
  const conferma = () =>
    api.verifica(parametri.get('token') ?? '').then(
      () => setEsito('Email confermata. Ora puoi accedere.'),
      (e: Error) => setEsito(e.message),
    );
  return (
    <Cornice titolo="Conferma la tua email">
      <button type="button" onClick={conferma}>
        Conferma
      </button>
      <p role="status">{esito}</p>
      <p>
        <Link to="/accesso">Vai all’accesso</Link>
      </p>
    </Cornice>
  );
}

export function Recupero() {
  const { messaggio, inCorso, invia } = useInvio(async (d) => (await api.recupero(String(d.get('email')))).messaggio);
  return (
    <Cornice titolo="Recupera la password">
      <form onSubmit={invia}>
        <Campo nome="email" etichetta="Email" tipo="email" />
        <p role="alert">{messaggio}</p>
        <button disabled={inCorso}>Invia il link</button>
      </form>
      {messaggio && !inCorso && <NotaLocale />}
      <p>
        <Link to="/accesso">Torna all’accesso</Link>
      </p>
    </Cornice>
  );
}

export function Reimposta() {
  const [parametri] = useSearchParams();
  const { messaggio, inCorso, invia } = useInvio(async (d) => {
    await api.reimposta(parametri.get('token') ?? '', String(d.get('password')));
    return 'Password cambiata. Ora puoi accedere.';
  });
  return (
    <Cornice titolo="Scegli una nuova password">
      <form onSubmit={invia}>
        <Campo nome="password" etichetta="Nuova password (almeno 10 caratteri)" tipo="password" minimo={10} />
        <p role="alert">{messaggio}</p>
        <button disabled={inCorso}>Cambia password</button>
      </form>
      <p>
        <Link to="/accesso">Vai all’accesso</Link>
      </p>
    </Cornice>
  );
}
