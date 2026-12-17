import { ModalitaEsperienza, type DatiRiepilogo } from '@sb/core';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from 'react-router';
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

type Collegamento = 'attesa' | 'pronto' | 'ASSENTE' | 'ACCOUNT_DIVERSO';

function AreaPersonale({ utente, uscito }: { utente: Utente; uscito: () => void }) {
  const [stato, setStato] = useState<Collegamento>('attesa');
  const [riepilogo, setRiepilogo] = useState<DatiRiepilogo>();
  const naviga = useNavigate();

  const ricarica = useCallback(async () => {
    const r = await chiediEstensione<DatiRiepilogo>({ tipo: 'GET_RIEPILOGO' });
    if (!r.ok) return setStato('ASSENTE');
    setRiepilogo(r.dati);
    setStato('pronto');
  }, []);

  const collega = useCallback(
    async (azzera: boolean) => {
      const r = await chiediEstensione({ tipo: 'COLLEGA_ACCOUNT', idUtente: utente.id, azzera });
      if (r.ok) await ricarica();
      else setStato(r.errore === 'ACCOUNT_DIVERSO' ? 'ACCOUNT_DIVERSO' : 'ASSENTE');
    },
    [utente.id, ricarica],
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
          Security Board
        </Link>
        <nav aria-label="Sezioni">
          <NavLink to="/" end>
            Postura
          </NavLink>
          <NavLink to="/missioni">Missioni</NavLink>
          {riepilogo?.modalita === ModalitaEsperienza.COMPETITIVA && <NavLink to="/classifica">Classifica</NavLink>}
          <NavLink to="/impostazioni">Impostazioni</NavLink>
          <button type="button" className="testo" onClick={esci}>
            Esci
          </button>
        </nav>
      </header>
      <main>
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
            <Route path="missioni" element={<Missioni completate={riepilogo.missioniCompletate} ricarica={ricarica} />} />
            <Route path="classifica" element={<Classifica modalita={riepilogo.modalita} condivide={riepilogo.syncAttiva} />} />
            <Route
              path="impostazioni"
              element={<Impostazioni riepilogo={riepilogo} ricarica={ricarica} cancellato={uscito} />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}
