interface Punto {
  settimana: string;
  valore: number | null;
}

const L = 280;
const A = 120;

/** Istogramma settimanale a serie singola: una misura, un asse, tabella equivalente. */
export function Grafico({ titolo, unita, punti }: { titolo: string; unita: string; punti: Punto[] }) {
  const massimo = Math.max(...punti.map((p) => p.valore ?? 0), unita === '%' ? 100 : 1);
  const passo = L / Math.max(punti.length, 6);
  const scrivi = (v: number | null) =>
    v === null ? 'nessun dato' : `${v.toLocaleString('it-IT', { maximumFractionDigits: 1 })}${unita === '%' ? '' : ' '}${unita}`;
  const ultimo = punti.at(-1);

  return (
    <figure>
      <figcaption>
        {titolo}
        <strong>{scrivi(ultimo?.valore ?? null)}</strong>
      </figcaption>
      <svg viewBox={`0 0 ${L} ${A + 2}`} role="img" aria-label={`${titolo}, andamento settimanale`}>
        {punti.map((p, i) => {
          const h = p.valore === null ? 0 : Math.max(2, (p.valore / massimo) * A);
          const x = i * passo + 1;
          const l = Math.min(passo - 2, 24);
          const r = Math.min(4, h);
          return (
            <g key={p.settimana} className="barra">
              <rect x={x - 1} y={0} width={passo} height={A} fill="transparent" />
              {h > 0 && (
                <path d={`M${x},${A} v${r - h} q0,${-r} ${r},${-r} h${l - 2 * r} q${r},0 ${r},${r} v${h - r} z`} />
              )}
              <title>{`${p.settimana}: ${scrivi(p.valore)}`}</title>
            </g>
          );
        })}
        <line x1={0} y1={A + 0.5} x2={L} y2={A + 0.5} />
      </svg>
      <details>
        <summary>Mostra i numeri</summary>
        <table>
          <thead>
            <tr>
              <th>Settimana</th>
              <th>{titolo}</th>
            </tr>
          </thead>
          <tbody>
            {punti.map((p) => (
              <tr key={p.settimana}>
                <td>{p.settimana}</td>
                <td>{scrivi(p.valore)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
