import { ModalitaEsperienza } from '@sb/core';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';

export function Classifica({ modalita, condivide }: { modalita: ModalitaEsperienza; condivide: boolean }) {
  const [righe, setRighe] = useState<Awaited<ReturnType<typeof api.classifica>>>();
  const [errore, setErrore] = useState('');
  const competitiva = modalita === ModalitaEsperienza.COMPETITIVA;

  useEffect(() => {
    if (competitiva) api.classifica().then(setRighe, (e: Error) => setErrore(e.message));
  }, [competitiva]);

  if (!competitiva)
    return (
      <>
        <h1>Classifica</h1>
        <p>
          Sei in modalità privata. Se ti va di confrontarti con gli altri, cambia modalità nelle{' '}
          <Link to="/impostazioni">impostazioni</Link>.
        </p>
      </>
    );

  return (
    <>
      <h1>Classifica</h1>
      {!condivide && (
        <p>
          Per comparire anche tu, attiva la condivisione nelle <Link to="/impostazioni">impostazioni</Link>.
        </p>
      )}
      <p role="alert">{errore}</p>
      {righe?.length === 0 && <p>Ancora nessuno in classifica.</p>}
      {!!righe?.length && (
        <table>
          <thead>
            <tr>
              <th>Posizione</th>
              <th>Pseudonimo</th>
              <th>Punti</th>
              <th>Giorni di fila</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((r, i) => (
              <tr key={r.pseudonimo}>
                <td>{i + 1}</td>
                <td>{r.pseudonimo}</td>
                <td>{r.punti}</td>
                <td>{r.streak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
