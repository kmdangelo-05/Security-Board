import { ModuloMicroLearning, type Domanda } from './microlearning';
import { TipoMinaccia } from './tipi';

const d = (testo: string, corretta: number, ...opzioni: string[]): Domanda => ({ testo, opzioni, corretta });
const m = (id: string, titolo: string, categoria: TipoMinaccia, scheda: string, domande: Domanda[]) =>
  new ModuloMicroLearning(id, titolo, categoria, scheda, domande);

const { ASSENZA_HTTPS: H, COOKIE_TRACCIAMENTO: C, PHISHING_DOM: P, MINACCIA_DINAMICA: D } = TipoMinaccia;

export const MODULI: ModuloMicroLearning[] = [
  m('https-1', 'Il lucchetto', H,
    'HTTPS cifra quello che invii e ricevi. Senza HTTPS, chi controlla la rete può leggere o modificare la pagina. Guarda l’inizio dell’indirizzo: deve essere https.',
    [
      d('Che cosa fa HTTPS?', 0, 'Cifra la comunicazione', 'Rende il sito più veloce', 'Blocca la pubblicità'),
      d('Con HTTP, chi può leggere ciò che invii?', 1, 'Nessuno', 'Chi controlla la rete', 'Solo il tuo computer'),
    ]),
  m('https-2', 'Il lucchetto non basta', H,
    'HTTPS protegge il viaggio dei dati, non garantisce che il sito sia onesto. Anche un sito truffa può avere il lucchetto. Controlla sempre il nome del sito.',
    [
      d('Un sito con il lucchetto è sempre affidabile?', 1, 'Sì', 'No', 'Solo se è colorato'),
      d('Oltre al lucchetto, che cosa controlli?', 0, 'Il nome del sito', 'La grafica', 'La velocità'),
    ]),
  m('https-3', 'Wi-Fi pubblico', H,
    'Sulle reti pubbliche altre persone possono osservare il traffico. Evita di accedere a banca o posta su pagine senza HTTPS. Nel dubbio usa la rete mobile.',
    [
      d('Sul Wi-Fi di un bar, una pagina di accesso senza HTTPS:', 2, 'È normale', 'Va bene se sei veloce', 'Non va usata'),
      d('Quale alternativa è più sicura?', 0, 'La rete mobile', 'Un’altra pagina HTTP', 'La modalità a schermo intero'),
    ]),
  m('cookie-1', 'Che cosa sono i cookie', C,
    'I cookie sono piccole memorie salvate dai siti. Quelli necessari fanno funzionare il sito. Quelli di tracciamento seguono le tue visite tra siti diversi.',
    [
      d('A che cosa servono i cookie di tracciamento?', 1, 'A salvare il carrello', 'A seguire le tue visite', 'A cifrare la password'),
      d('I cookie necessari:', 0, 'Fanno funzionare il sito', 'Servono solo alla pubblicità', 'Sono virus'),
    ]),
  m('cookie-2', 'Il banner giusto', C,
    'Nel banner cerca “Rifiuta” o “Solo necessari”. Accettare tutto è la scelta più rapida, ma autorizza il tracciamento. Il sito deve funzionare anche se rifiuti.',
    [
      d('Quale scelta limita il tracciamento?', 2, 'Accetta tutto', 'Chiudere il computer', 'Solo necessari'),
      d('Se rifiuti i cookie non necessari, il sito di solito:', 0, 'Funziona lo stesso', 'Si cancella', 'Ti blocca per sempre'),
    ]),
  m('cookie-3', 'Fare pulizia', C,
    'Puoi cancellare i cookie dalle impostazioni del browser e bloccare quelli di terze parti. Ogni tanto una pulizia riduce il profilo costruito su di te.',
    [
      d('Dove si cancellano i cookie?', 0, 'Nelle impostazioni del browser', 'Nella posta', 'Sul router'),
      d('Bloccare i cookie di terze parti:', 1, 'Spegne internet', 'Riduce il tracciamento', 'Elimina le password'),
    ]),
  m('phishing-1', 'La fretta è un segnale', P,
    'I truffatori mettono fretta: “account sospeso”, “entro 24 ore”. Fermati. Non cliccare il link ricevuto: apri il sito digitando tu l’indirizzo.',
    [
      d('Un messaggio dice “agisci subito o perdi l’account”. Che fai?', 1, 'Clicco subito', 'Mi fermo e verifico', 'Rispondo con la password'),
      d('Come raggiungi il sito in sicurezza?', 0, 'Digito l’indirizzo', 'Uso il link del messaggio', 'Chiedo al mittente'),
    ]),
  m('phishing-2', 'Leggere l’indirizzo', P,
    'Conta la parte finale del dominio. In paypal.accesso-sicuro.xyz il sito è accesso-sicuro.xyz, non PayPal. Attento anche alle lettere scambiate.',
    [
      d('A chi appartiene poste.verifica-dati.com?', 2, 'A Poste', 'A nessuno', 'A verifica-dati.com'),
      d('Quale parte dell’indirizzo conta di più?', 0, 'Il dominio finale', 'La prima parola', 'Il colore'),
    ]),
  m('phishing-3', 'Dati richiesti', P,
    'Banche e servizi seri non chiedono password o codici via messaggio. Il codice ricevuto sul telefono serve solo a te: non dettarlo a nessuno.',
    [
      d('Un operatore chiede il codice arrivato via SMS:', 1, 'Lo leggo', 'Non lo comunico', 'Lo invio via mail'),
      d('La banca chiede la password per email:', 0, 'È un segnale di truffa', 'È normale', 'È obbligatorio'),
    ]),
  m('dinamica-1', 'Siti segnalati', D,
    'Alcuni siti compaiono in elenchi pubblici di truffe. Se ricevi l’avviso, chiudi la pagina. Non scaricare nulla e non inserire dati.',
    [
      d('Un sito è segnalato come pericoloso. Che fai?', 0, 'Lo lascio', 'Lo esploro', 'Inserisco dati finti'),
      d('E un file proposto da quel sito?', 2, 'Lo apro', 'Lo inoltro', 'Non lo scarico'),
    ]),
  m('dinamica-2', 'Falsi allarmi virus', D,
    'Una pagina web non può scansionare il tuo computer. “Sei infetto, chiama questo numero” è una truffa. Chiudi la scheda e non telefonare.',
    [
      d('Una pagina dice che il PC è infetto:', 1, 'Chiamo il numero', 'Chiudo la scheda', 'Installo ciò che propone'),
      d('Può un sito scansionare il tuo computer?', 0, 'No', 'Sì, sempre', 'Solo di notte'),
    ]),
  m('dinamica-3', 'Comandi da incollare', D,
    'Se un sito chiede di premere Win+R o aprire il terminale e incollare un comando per “dimostrare di essere umano”, è un attacco. Non farlo mai.',
    [
      d('Un captcha chiede di incollare un comando:', 2, 'Lo faccio', 'Lo faccio a metà', 'È un attacco, chiudo'),
      d('Un vero captcha chiede di usare il terminale?', 0, 'No', 'Sì', 'Solo su alcuni siti'),
    ]),
];

/** Le missioni si sbloccano in ordine all'interno di ogni categoria. */
export function moduloSbloccato(id: string, completati: string[]): boolean {
  const modulo = MODULI.find((x) => x.idModulo === id);
  if (!modulo) return false;
  const categoria = MODULI.filter((x) => x.categoria === modulo.categoria);
  return categoria.slice(0, categoria.indexOf(modulo)).every((x) => completati.includes(x.idModulo));
}
