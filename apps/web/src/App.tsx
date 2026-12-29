import { ModalitaEsperienza, type DatiRiepilogo } from '@sb/core';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { api, type Utente } from './api';
import { chiediEstensione } from './bridge';
import { Accesso, Recupero, Registrazione, Reimposta, Verifica } from './pagine/Accesso';
import { Classifica } from './pagine/Classifica';
import { Dashboard } from './pagine/Dashboard';
import { Impostazioni } from './pagine/Impostazioni';
import { Missioni } from './pagine/Missioni';
import { Privacy } from './pagine/Privacy';

export function App() {
  const [utente, setUtente] = useState<Utente | null>();

  useEffect(() => {
    api.me().then(setUtente, () => setUtente(null));
  }, []);

  return (
    <Routes>
      <Route path="/accesso" element={<Accesso entrato={setUtente} />} />
      <Route path="/registrazione" element={<Registrazione />} />
      <Route path="/verifica" element={<Verifica />} />
      <Route path="/recupero" element={<Recupero />} />
      <Route path="/reimposta" element={<Reimposta />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route
        path="*"
        element={
          utente === undefined ? (
            <p className="attesa">Un momento…</p>
          ) : utente === null ? (
            <Navigate to="/accesso" replace />
          ) : (
            <AreaPersonale utente={utente} uscito={() => setUtente(null)} />
          )
        }
      />
    </Routes>
  );
}

const Icona = ({ d }: { d: string }) => (
  <svg className="icona" viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

type Collegamento = 'attesa' | 'pronto' | 'ASSENTE' | 'ACCOUNT_DIVERSO';

function AreaPersonale({ utente, uscito }: { utente: Utente; uscito: () => void }) {
  const [stato, setStato] = useState<Collegamento>('attesa');
  const [riepilogo, setRiepilogo] = useState<DatiRiepilogo>();
  const naviga = useNavigate();
  const { pathname } = useLocation();

  const ricarica = useCallback(async () => {
    const r = await chiediEstensione<DatiRiepilogo>({ tipo: 'GET_RIEPILOGO' });
    if (!r.ok) return setStato('ASSENTE');
    setRiepilogo(r.dati);
    setStato('pronto');
    return r.dati;
  }, []);

  // se sul server la condivisione è attiva ma questo browser non la sa (estensione reinstallata),
  // si riattiva da sola: l'estensione rilegge i dati dal database
  const ripristina = useCallback(async () => {
    const dati = await ricarica();
    if (!dati) return;
    if (!dati.syncAttiva) {
      try {
        if (!(await api.statoSync()).attiva) return;
        const { token } = await api.creaTokenSync();
        if (!(await chiediEstensione({ tipo: 'ATTIVA_SYNC', token })).ok) return;
      } catch {
        return; // si ritenta alla prossima visita
      }
    }
    // il dialogo con il server dura qualche secondo: poi si rilegge
    for (const attesa of [1500, 5000]) setTimeout(() => void ricarica(), attesa);
  }, [ricarica]);

  const collega = useCallback(
    async (azzera: boolean) => {
      const r = await chiediEstensione({ tipo: 'COLLEGA_ACCOUNT', idUtente: utente.id, azzera });
      if (r.ok) await ripristina();
      else setStato(r.errore === 'ACCOUNT_DIVERSO' ? 'ACCOUNT_DIVERSO' : 'ASSENTE');
    },
    [utente.id, ripristina],
  );

  useEffect(() => {
    void collega(false);
  }, [collega]);

  const esci = async () => {
    await api.uscita().catch(() => {});
    uscito();
    naviga('/accesso');
  };

  return (
    <>
      <header>
        <Link to="/" className="marchio">
          <img src="/logo.png" alt="" width="36" height="36" />
          Security Board
        </Link>
        <nav aria-label="Sezioni">
          <NavLink to="/" end>
            <Icona d="M4 13a8 8 0 0 1 16 0M12 13l4-4M4 18h16" />
            Postura
          </NavLink>
          <NavLink to="/missioni">
            <Icona d="M5 21V4h11l-2 4 2 4H5" />
            Missioni
          </NavLink>
          {riepilogo?.modalita === ModalitaEsperienza.COMPETITIVA && (
            <NavLink to="/classifica">
              <Icona d="M6 20v-6M12 20V4M18 20v-10" />
              Classifica
            </NavLink>
          )}
          <NavLink to="/impostazioni">
            <Icona d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" />
            Impostazioni
          </NavLink>
          <button type="button" className="testo" onClick={esci}>
            Esci
          </button>
        </nav>
      </header>
      {/* la chiave sul percorso fa ripartire l'animazione d'ingresso a ogni cambio di sezione */}
      <main key={pathname} className="pagina">
        {stato === 'attesa' && <p className="attesa">Un momento…</p>}
        {stato === 'ASSENTE' && (
          <section>
            <h1>Installa l’estensione</h1>
            <p>
              Punti, missioni e avvisi vivono nell’estensione Security Board, sul tuo computer. Installala in Chrome, Edge o Brave
              e poi ricarica questa pagina.
            </p>
            <button type="button" onClick={() => collega(false)}>
              Ho installato, riprova
            </button>
          </section>
        )}
        {stato === 'ACCOUNT_DIVERSO' && (
          <section>
            <h1>Questo browser è collegato a un altro account</h1>
            <p>
              Per usare {utente.email} qui vanno cancellati punti, missioni e storico salvati in questo browser. In alternativa
              esci e accedi con l’altro account.
            </p>
            <button type="button" className="pericolo" onClick={() => collega(true)}>
              Azzera i dati di questo browser
            </button>
          </section>
        )}
        {stato === 'pronto' && riepilogo && (
          <Routes>
            <Route index element={<Dashboard riepilogo={riepilogo} />} />
            <Route path="missioni" element={<Missioni completate={riepilogo.missioniCompletate} ricarica={async () => void (await ricarica())} />} />
            <Route path="classifica" element={<Classifica modalita={riepilogo.modalita} condivide={riepilogo.syncAttiva} />} />
            <Route
              path="impostazioni"
              element={<Impostazioni riepilogo={riepilogo} ricarica={async () => void (await ricarica())} cancellato={uscito} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}
