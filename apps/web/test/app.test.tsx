// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { App } from '../src/App';
import { Grafico } from '../src/pagine/Grafico';

const riepilogo = {
  punti: 30, streak: 1, badge: ['PRIMA_AZIONE'], modalita: 'PRIVATA', penalitaAttive: false, postura: null,
  kpi: { mtvdMedioSec: null, mdaMedioSec: null, tassoRecidiva: null, n: 0 }, settimane: [], missioniCompletate: [], syncAttiva: false,
};
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

function server(connesso: boolean) {
  const f = vi.fn(async (url: string) =>
    url === '/api/me'
      ? connesso ? json({ id: 'u1', email: 'prova@esempio.it', pseudonimo: 'volpe' }) : json({ messaggio: 'no' }, 401)
      : json(url === '/api/registrazione' ? { messaggio: 'Controlla la tua email.' } : {}),
  );
  vi.stubGlobal('fetch', f);
  return f;
}
function estensione(risposte: Record<string, unknown> = {}) {
  const invia = vi.fn(async (_id: string, m: { tipo: string }) => risposte[m.tipo] ?? { ok: true, dati: m.tipo === 'GET_RIEPILOGO' ? riepilogo : null });
  vi.stubGlobal('chrome', { runtime: { sendMessage: invia } });
  return invia;
}
const apri = (percorso: string) =>
  render(<MemoryRouter initialEntries={[percorso]}><App /></MemoryRouter>);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('senza avvisi il prossimo passo è la pagina di prova', async () => {
  server(true);
  estensione();
  apri('/');
  const prova = await screen.findByRole('link', { name: 'Apri la pagina di prova' });
  expect(prova.getAttribute('href')).toBe('http://neverssl.com');
});

test('dopo il primo avviso il prossimo passo è la missione sbloccata', async () => {
  server(true);
  estensione({ GET_RIEPILOGO: { ok: true, dati: { ...riepilogo, kpi: { ...riepilogo.kpi, n: 1 } } } });
  apri('/');
  expect((await screen.findByRole('link', { name: 'Inizia' })).getAttribute('href')).toBe('/missioni');
});

test('in locale la registrazione dice dove trovare il link', async () => {
  server(false);
  apri('/registrazione');
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'prova@esempio.it' } });
  fireEvent.click(screen.getByLabelText('Ho almeno 14 anni'));
  fireEvent.submit(screen.getByRole('button', { name: 'Crea account' }).closest('form')!);
  expect(await screen.findByText(/finestra del server/)).toBeTruthy();
});

test('registrazione senza dichiarare l’età: nessuna richiesta', async () => {
  const f = server(false);
  apri('/registrazione');
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'prova@esempio.it' } });
  fireEvent.change(screen.getByLabelText('Pseudonimo'), { target: { value: 'volpe' } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'una-password-lunga' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Crea account' }).closest('form')!);
  expect(await screen.findByText(/almeno 14 anni per/)).toBeTruthy();
  expect(f.mock.calls.filter(([u]) => u === '/api/registrazione')).toHaveLength(0);
});

test('pagina protetta senza sessione: si va all’accesso', async () => {
  server(false);
  apri('/impostazioni');
  expect(await screen.findByRole('button', { name: 'Accedi' })).toBeTruthy();
});

test('senza estensione: si spiega come installarla', async () => {
  server(true);
  apri('/');
  expect(await screen.findByRole('heading', { name: 'Installa l’estensione' })).toBeTruthy();
});

test('dashboard privata: postura non disponibile e nessuna classifica', async () => {
  server(true);
  estensione();
  apri('/');
  expect(await screen.findByText('non ancora disponibile')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Classifica' })).toBeNull();
});

test('account diverso: chiede conferma prima di azzerare', async () => {
  server(true);
  const invia = estensione({ COLLEGA_ACCOUNT: { ok: false, errore: 'ACCOUNT_DIVERSO' } });
  apri('/');
  expect(await screen.findByRole('button', { name: 'Azzera i dati di questo browser' })).toBeTruthy();
  expect(invia.mock.calls.some(([, m]) => (m as any).azzera === true)).toBe(false);
});

test('quiz errato: messaggio incoraggiante, senza punti', async () => {
  server(true);
  estensione({ COMPLETA_MISSIONE: { ok: false, errore: 'QUIZ_ERRATO' } });
  apri('/missioni');
  fireEvent.click(await screen.findByRole('button', { name: /Il lucchetto$/ }));
  for (const gruppo of screen.getAllByRole('group')) fireEvent.click(gruppo.querySelector('input')!);
  fireEvent.click(screen.getByRole('button', { name: 'Controlla le risposte' }));
  expect(await screen.findByText(/Quasi!/)).toBeTruthy();
});

test('la condivisione dei dati è disattivata finché non la si sceglie', async () => {
  server(true);
  estensione();
  apri('/impostazioni');
  const casella = (await screen.findByLabelText(/Condividi punteggio/)) as HTMLInputElement;
  expect(casella.checked).toBe(false);
});

test('i numeri dei grafici sono scritti all’italiana', () => {
  render(<Grafico titolo="Avvisi ignorati" unita="%" punti={[{ settimana: '2026-W51', valore: 12.34 }]} />);
  expect(screen.getAllByText('12,3%').length).toBeGreaterThan(0);
});

test('se l’estensione non risponde non si dichiara il salvataggio', async () => {
  server(true);
  estensione({ IMPOSTA_MODALITA: { ok: false, errore: 'SCHEMA' } });
  apri('/impostazioni');
  fireEvent.click(await screen.findByLabelText(/^Competitiva/));
  expect(await screen.findByText(/L’estensione non risponde/)).toBeTruthy();
  expect(screen.queryByText('Modalità salvata.')).toBeNull();
});

test('condivisione non attivata nel browser: il token sul server viene revocato', async () => {
  const f = server(true);
  estensione({ ATTIVA_SYNC: { ok: false, errore: 'SCHEMA' } });
  apri('/impostazioni');
  fireEvent.click(await screen.findByLabelText(/Condividi punteggio/));
  expect(await screen.findByText(/L’estensione non risponde/)).toBeTruthy();
  expect(f.mock.calls.some((c: any[]) => c[0] === '/api/sync/revoca' && c[1]?.method === 'POST')).toBe(true);
});

test('estensione reinstallata: se sul server la condivisione è attiva si riattiva da sola', async () => {
  const f = server(true);
  f.mockImplementation(async (url: string) =>
    json(url === '/api/me' ? { id: 'u1', email: 'prova@esempio.it', pseudonimo: 'volpe' }
      : url === '/api/sync/stato' ? { attiva: true } : { token: 'token-di-prova-123456' }),
  );
  const invia = estensione();
  apri('/');
  await vi.waitFor(() => expect(invia.mock.calls.some(([, m]) => m.tipo === 'ATTIVA_SYNC')).toBe(true));
});
