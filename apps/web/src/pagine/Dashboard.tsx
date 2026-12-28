import { BADGE, type DatiRiepilogo } from '@sb/core';
import { Grafico } from './Grafico';
import { Riepilogo } from './Riepilogo';

export function Dashboard({ riepilogo: r }: { riepilogo: DatiRiepilogo }) {
  const serie = (f: (s: DatiRiepilogo['settimane'][number]) => number | null) =>
    r.settimane.map((s) => ({ settimana: s.settimana, valore: f(s) }));

  return (
    <>
      <section aria-labelledby="titolo-postura">
        <h1 id="titolo-postura">La tua postura di sicurezza</h1>
        <Riepilogo r={r} />
      </section>

      <section aria-labelledby="titolo-andamento">
        <h2 id="titolo-andamento">Come stai andando</h2>
        {r.settimane.length === 0 ? (
          <p>I grafici si riempiono con le tue risposte agli avvisi, settimana dopo settimana.</p>
        ) : (
          <div className="grafici">
            <Grafico titolo="Tempo per accorgerti" unita="s" punti={serie((s) => s.mtvdMedioSec)} />
            <Grafico titolo="Tempo per reagire" unita="s" punti={serie((s) => s.mdaMedioSec)} />
            <Grafico titolo="Avvisi ignorati" unita="%" punti={serie((s) => (s.tassoRecidiva === null ? null : s.tassoRecidiva * 100))} />
          </div>
        )}
      </section>

      <section aria-labelledby="titolo-badge">
        <h2 id="titolo-badge">Badge</h2>
        <ul className="badge">
          {BADGE.map((b) => {
            const preso = r.badge.includes(b.codice);
            return (
              <li key={b.codice} className={preso ? 'card preso' : 'card'}>
                <i aria-hidden="true">{preso ? '★' : '☆'}</i>
                <b>{b.nome}</b> {b.descrizione} <span>{preso ? 'Ottenuto' : 'Da ottenere'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
