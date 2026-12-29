import { ModalitaEsperienza, type DatiRiepilogo } from '@sb/core';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../api';
import { chiediEstensione } from '../bridge';

const MUTA = 'L’estensione non risponde. Ricarica la pagina e riprova.';

interface Props {
  riepilogo: DatiRiepilogo;
  ricarica: () => Promise<void>;
  cancellato: () => void;
}

export function Impostazioni({ riepilogo: r, ricarica, cancellato }: Props) {
  const [messaggio, setMessaggio] = useState('');
  const naviga = useNavigate();
  const competitiva = r.modalita === ModalitaEsperienza.COMPETITIVA;

  const esegui = async (azione: () => Promise<string>) => {
    setMessaggio('');
    try {
      setMessaggio(await azione());
    } catch (e) {
      setMessaggio((e as Error).message);
    }
    await ricarica();
  };

  const modalita = (m: ModalitaEsperienza, penalitaAttive: boolean) =>
    esegui(async () => {
      const risposta = await chiediEstensione({ tipo: 'IMPOSTA_MODALITA', modalita: m, penalitaAttive });
      if (!risposta.ok) throw new Error(MUTA);
      return 'Modalità salvata.';
    });

  const condivisione = (attiva: boolean) =>
    esegui(async () => {
      if (attiva) {
        const { token } = await api.creaTokenSync();
        const risposta = await chiediEstensione({ tipo: 'ATTIVA_SYNC', token });
        if (!risposta.ok) {
          await api.revocaSync();
          throw new Error(MUTA);
        }
        setTimeout(() => void ricarica(), 2500); // il tempo di rileggere dal server
        return 'Condivisione attivata.';
      }
      // prima si ferma l'invio dal browser, poi si cancellano i dati sul server
      await chiediEstensione({ tipo: 'DISATTIVA_SYNC' });
      await api.revocaSync();
      return 'Condivisione disattivata e dati cancellati dal server.';
    });

  const esporta = () =>
    esegui(async () => {
      const locale = await chiediEstensione<object>({ tipo: 'ESPORTA' });
      const tutto = { server: await api.esporta(), questoBrowser: locale.ok ? locale.dati : null };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(tutto, null, 2)], { type: 'application/json' }));
      a.download = 'security-board-i-miei-dati.json';
      a.click();
      URL.revokeObjectURL(a.href);
      return 'File scaricato.';
    });

  const cancella = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const password = String(new FormData(ev.currentTarget).get('password'));
    void esegui(async () => {
      await api.cancella(password);
      await chiediEstensione({ tipo: 'DISATTIVA_SYNC' });
      cancellato();
      naviga('/accesso');
      return 'Account cancellato.';
    });
  };

  return (
    <>
      <h1>Impostazioni</h1>
      <p role="status">{messaggio}</p>

      <fieldset>
        <legend>Come vuoi progredire</legend>
        <label className="spunta">
          <input type="radio" name="modalita" checked={!competitiva} onChange={() => modalita(ModalitaEsperienza.PRIVATA, r.penalitaAttive)} />
          Privata: solo tu vedi i progressi, nessun punto in meno
        </label>
        <label className="spunta">
          <input type="radio" name="modalita" checked={competitiva} onChange={() => modalita(ModalitaEsperienza.COMPETITIVA, r.penalitaAttive)} />
          Competitiva: classifica con gli altri
        </label>
        <label className="spunta">
          <input type="checkbox" disabled={!competitiva} checked={competitiva && r.penalitaAttive}
            onChange={(e) => modalita(r.modalita, e.target.checked)} />
          Togli 5 punti quando ignoro un avviso
        </label>
      </fieldset>

      <fieldset>
        <legend>Dati sul server</legend>
        <label className="spunta">
          <input type="checkbox" checked={r.syncAttiva} onChange={(e) => condivisione(e.target.checked)} />
          Condividi punteggio, giorni di fila, missioni, badge e medie settimanali
        </label>
        <p className="nota">
          Serve per la classifica. Gli indirizzi e le pagine che visiti non vengono mai inviati. <Link to="/privacy">Informativa</Link>
        </p>
      </fieldset>

      <section>
        <h2>I tuoi dati</h2>
        <button type="button" onClick={esporta}>
          Scarica i miei dati
        </button>
        <form onSubmit={cancella}>
          <h3>Cancella account</h3>
          <p>Elimina dal server l’account e tutto ciò che hai condiviso. Non si può annullare.</p>
          <label className="campo">
            Password
            <input name="password" type="password" required />
          </label>
          <button className="pericolo">Cancella il mio account</button>
        </form>
      </section>
    </>
  );
}
