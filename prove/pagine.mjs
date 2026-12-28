// Pagine finte per provare a mano gli avvisi dell'estensione. Avvio: node prove/pagine.mjs
import { createServer } from 'node:http';

const PORTA = 4200;
// *.127.0.0.1.nip.io punta a questo computer ma, a differenza di localhost, l'estensione lo analizza
const url = (nome) => `http://${nome}.127.0.0.1.nip.io:${PORTA}/${nome}`;
const password = '<p><label>Password <input type="password"></label></p><button>Entra</button>';

const PROVE = {
  paypal: ['Phishing: marchio falso e urgenza', 'Possibile truffa',
    `<h1>Il tuo account sarà sospeso</h1><p>Verifica subito i tuoi dati.</p><form onsubmit="return false">${password}</form>`],
  modulo: ['Phishing: password spedita a un altro sito', 'Possibile truffa',
    `<h1>Azione richiesta</h1><form action="http://raccolta.example/">${password}</form>`],
  virus: ['Falso virus', 'Possibile truffa',
    '<h1>Il tuo computer è stato infettato</h1><p>Chiama subito l’assistenza e non chiudere questa pagina.</p>'],
  esegui: ['Comando da incollare (Win+R)', 'Possibile truffa',
    '<h1>Errore di visualizzazione</h1><p>Premi Win+R, incolla il testo e premi Invio.</p>'],
  captcha: ['Falsa verifica umana', 'Possibile truffa',
    '<h1>Verifica di essere umano</h1><p>Apri PowerShell e incolla il codice.</p>'],
  accesso: ['Login senza HTTPS (clicca nel campo password)', 'Connessione non cifrata',
    `<h1>Area riservata</h1><form onsubmit="return false">${password}</form>`],
  cookie: ['Cookie traccianti (prima chiudi l’avviso HTTPS, poi «Accetta tutto»)', 'Questo sito può seguirti',
    `<h1>Negozio</h1><div><p>Usiamo i cookie.</p><button onclick="document.cookie='_ga=1; path=/'; this.textContent='Fatto'">Accetta tutto</button></div>`],
  articolo: ['Controllo falsi allarmi: deve dire solo HTTPS, NON truffa', 'Connessione non cifrata',
    '<h1>Guida</h1><p>Se il tuo computer è stato infettato, aggiorna l’antivirus.</p>'],
};

const documento = (corpo) =>
  `<!doctype html><html lang="it"><meta charset="utf-8"><title>Prova</title><body style="font:18px system-ui;margin:40px">${corpo}</body></html>`;

const indice = documento(
  `<h1>Prove di Security Board</h1><ol>${Object.entries(PROVE)
    .map(([nome, [titolo, atteso]]) => `<li><a href="${url(nome)}" target="_blank">${titolo}</a> → atteso: «${atteso}»</li>`)
    .join('')}</ol>`,
);

createServer((req, res) => {
  const prova = PROVE[req.url.slice(1).split('?')[0]];
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(prova ? documento(prova[2]) : indice);
}).listen(PORTA, '127.0.0.1', () => console.log(`Apri http://localhost:${PORTA}`));
