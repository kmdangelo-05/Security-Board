import { MODULI, moduloSbloccato, type DatiRiepilogo } from '@sb/core';
import { Link } from 'react-router';
import { useConteggio } from '../movimento';

const RAGGIO = 54;
const GIRO = 2 * Math.PI * RAGGIO;

function Anello({ postura }: { postura: number | null }) {
  const mostrato = useConteggio(postura ?? 0);
  return (
    <div className="anello">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <defs>
          <linearGradient id="sfumatura" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#22c55e" />
            <stop offset="1" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <circle className="pista" cx="64" cy="64" r={RAGGIO} />
        <circle
          className="arco"
          cx="64"
          cy="64"
          r={RAGGIO}
          stroke="url(#sfumatura)"
          strokeDasharray={GIRO}
          strokeDashoffset={GIRO * (1 - (postura ?? 0) / 100)}
        />
      </svg>
      {postura === null ? (
        <p className="indice vuoto">non ancora disponibile</p>
      ) : (
        <p className="indice">
          {mostrato} <span>su 100</span>
        </p>
      )}
    </div>
  );
}

function ProssimoPasso({ r }: { r: DatiRiepilogo }) {
  const missione = MODULI.find((m) => !r.missioniCompletate.includes(m.idModulo) && moduloSbloccato(m.idModulo, r.missioniCompletate));

  if (r.kpi.n === 0)
    return (
      <aside className="card passo">
        <div>
          <p className="occhiello">Prossimo passo</p>
          <h2>Prova il tuo primo avviso</h2>
          <p>
            Apri un sito di prova senza HTTPS: l’estensione mostrerà un riquadro. Scegli «Passa a HTTPS» (quel sito non ce l’ha, e
            te lo dirà), poi torna qui e ricarica la pagina.
          </p>
        </div>
        <a className="bottone" href="http://neverssl.com" target="_blank" rel="noopener">
          Apri la pagina di prova
        </a>
      </aside>
    );

  return (
    <aside className="card passo">
      <div>
        <p className="occhiello">Prossimo passo</p>
        <h2>{missione ? missione.titolo : 'Hai completato tutto'}</h2>
        <p>
          {missione
            ? `Un minuto di lettura e due domande: vale ${missione.puntiBonus} punti.`
            : 'Continua a navigare con attenzione: ogni scelta corretta aggiorna il tuo indice.'}
        </p>
      </div>
      {missione && (
        <Link className="bottone" to="/missioni">
          Inizia
        </Link>
      )}
    </aside>
  );
}

export function Riepilogo({ r }: { r: DatiRiepilogo }) {
  const punti = useConteggio(r.punti);
  const giorni = useConteggio(r.streak);
  return (
    <>
      <div className="eroe">
        <div className="card">
          <Anello postura={r.postura} />
        </div>
        <p className="card riquadro">
          <strong>{punti}</strong> <span>punti</span>
        </p>
        <p className="card riquadro">
          <strong>{giorni}</strong> <span>{r.streak === 1 ? 'giorno di fila' : 'giorni di fila'}</span>
        </p>
      </div>
      {r.postura === null && <p className="nota">Naviga come sempre: l’indice compare dopo il primo avviso a cui rispondi.</p>}
      <ProssimoPasso r={r} />
    </>
  );
}
