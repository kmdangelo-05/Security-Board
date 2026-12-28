import { MODULI, TipoMinaccia, moduloSbloccato, type ModuloMicroLearning } from '@sb/core';
import { useState, type FormEvent } from 'react';
import { chiediEstensione } from '../bridge';

const CATEGORIE: Record<TipoMinaccia, string> = {
  [TipoMinaccia.ASSENZA_HTTPS]: 'Connessioni cifrate',
  [TipoMinaccia.COOKIE_TRACCIAMENTO]: 'Cookie e tracciamento',
  [TipoMinaccia.PHISHING_DOM]: 'Truffe e phishing',
  [TipoMinaccia.MINACCIA_DINAMICA]: 'Siti pericolosi',
};

const COLORI = ['#4f46e5', '#06b6d4', '#22c55e', '#f59e0b', '#ec4899'];

export function Missioni({ completate, ricarica }: { completate: string[]; ricarica: () => Promise<void> }) {
  const [aperta, setAperta] = useState<ModuloMicroLearning>();

  if (aperta) return <Missione modulo={aperta} fatta={completate.includes(aperta.idModulo)} ricarica={ricarica} chiudi={() => setAperta(undefined)} />;

  return (
    <>
      <h1>Missioni</h1>
      <p>Ogni missione dura un minuto: una scheda e due domande.</p>
      <div className="avanzamento" aria-hidden="true">
        <i style={{ width: `${(completate.length / MODULI.length) * 100}%` }} />
      </div>
      <p className="nota">
        {completate.length} di {MODULI.length} completate
      </p>
      <div className="categorie">
        {Object.values(TipoMinaccia).map((tipo) => (
          <section key={tipo} className="card">
            <h2>{CATEGORIE[tipo]}</h2>
            <ol className="percorso">
              {MODULI.filter((m) => m.categoria === tipo).map((m, i) => {
                const fatta = completate.includes(m.idModulo);
                const sbloccata = moduloSbloccato(m.idModulo, completate);
                return (
                  <li key={m.idModulo} className={fatta ? 'fatta' : sbloccata ? 'aperta' : 'chiusa'}>
                    <i aria-hidden="true">{fatta ? '✓' : i + 1}</i>
                    <button type="button" disabled={!sbloccata} onClick={() => setAperta(m)}>
                      {m.titolo}
                    </button>
                    <span>{fatta ? 'Completata' : sbloccata ? `${m.puntiBonus} punti` : 'Completa la precedente'}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}

function Missione(p: { modulo: ModuloMicroLearning; fatta: boolean; ricarica: () => Promise<void>; chiudi: () => void }) {
  const [messaggio, setMessaggio] = useState('');
  const invia = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const dati = new FormData(ev.currentTarget);
    const risposte = p.modulo.domande.map((_, i) => Number(dati.get(`d${i}`) ?? 9));
    const r = await chiediEstensione<{ punti: number }>({ tipo: 'COMPLETA_MISSIONE', idModulo: p.modulo.idModulo, risposte });
    if (r.ok) {
      setMessaggio(r.dati.punti ? `Ben fatto! +${r.dati.punti} punti.` : 'Giusto! Questa missione l’avevi già completata.');
      await p.ricarica();
    } else setMessaggio(r.errore === 'QUIZ_ERRATO' ? 'Quasi! Rileggi la scheda e riprova.' : 'Non riesco a parlare con l’estensione.');
  };

  return (
    <article>
      <button type="button" className="testo" onClick={p.chiudi}>
        Torna alle missioni
      </button>
      <h1>{p.modulo.titolo}</h1>
      <p className="scheda">{p.modulo.scheda}</p>
      <form onSubmit={invia}>
        {p.modulo.domande.map((d, i) => (
          <fieldset key={d.testo}>
            <legend>{d.testo}</legend>
            {d.opzioni.map((o, j) => (
              <label key={o} className="spunta">
                <input type="radio" name={`d${i}`} value={j} required /> {o}
              </label>
            ))}
          </fieldset>
        ))}
        <p role="status">{messaggio}</p>
        <button>Controlla le risposte</button>
      </form>
      {messaggio.startsWith('Ben fatto') && (
        <div className="festa" aria-hidden="true">
          {Array.from({ length: 40 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.07}s`, background: COLORI[i % COLORI.length] }} />
          ))}
        </div>
      )}
    </article>
  );
}
