import { Link } from 'react-router';

export function Privacy() {
  return (
    <main className="ingresso">
      <h1>Come trattiamo i tuoi dati</h1>
      <h2>Restano sul tuo computer</h2>
      <p>
        L’estensione analizza le pagine nel browser. Gli indirizzi e il contenuto dei siti che visiti non vengono salvati nello
        storico e non vengono inviati a nessuno. Punti, missioni e tempi di reazione sono cifrati nel browser.
      </p>
      <h2>Arrivano al server</h2>
      <p>
        Per l’account: email, pseudonimo e un’impronta della password. Solo se attivi la condivisione: punteggio, giorni di fila,
        ultimo giorno di attività, missioni completate, badge, modalità e medie settimanali dei tempi di reazione.
      </p>
      <h2>Cosa scarica l’estensione</h2>
      <p>
        Un elenco pubblico di siti di phishing (Phishing.Database, da GitHub). Il confronto avviene sul tuo computer. Come per
        ogni download, GitHub vede il tuo indirizzo IP.
      </p>
      <h2>I tuoi diritti</h2>
      <p>
        Puoi scaricare i tuoi dati, disattivare la condivisione (i dati condivisi vengono cancellati) ed eliminare l’account
        dalle impostazioni. L’account è riservato a chi ha almeno 14 anni.
      </p>
      <p>
        <Link to="/">Torna all’app</Link>
      </p>
    </main>
  );
}
