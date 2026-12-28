import { TipoMinaccia, type AlertContestuale, type CaratteristichePagina } from '@sb/core';
import { gestisciMessaggioPagina, type Dipendenze } from '../src/sw/avvisi';
import { ArchivioLocaleChrome } from '../src/sw/archivio-locale';
import { chiaveProva, cookieFinti, memoria } from './supporto';

const c: CaratteristichePagina = { hostname: 'ignorato', haCampoPassword: false, hostAzioniPassword: [], testoVisibile: '', link: [] };
const mittente = { url: 'http://sito.test/pagina' };

function ambiente(extra: Partial<Dipendenze> = {}): Dipendenze {
  return {
    archivio: new ArchivioLocaleChrome(memoria(), chiaveProva()),
    sessione: memoria(),
    lista: { contiene: async () => false },
    cookie: cookieFinti([]),
    rispondeHttps: async () => true,
    ...extra,
  };
}
const analizza = async (d: Dipendenze) => (await gestisciMessaggioPagina({ tipo: 'ANALIZZA', c }, mittente, d)) as AlertContestuale | null;
const reagisci = (d: Dipendenze, idAlert: string, scelta: 'AZIONE' | 'IGNORA' | 'FALSO_ALLARME') =>
  gestisciMessaggioPagina({ tipo: 'REAZIONE', idAlert, t0: 0, r: { scelta, tFocus: 1000, tClick: 1500 } }, mittente, d);

test('l’avviso ricompare a ogni visita, anche dopo la risposta', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  expect(a.minaccia.tipo).toBe(TipoMinaccia.ASSENZA_HTTPS);
  await gestisciMessaggioPagina({ tipo: 'MOSTRATO', idAlert: a.idAlert }, mittente, d);
  expect((await d.archivio.leggiStato()).storicoTemplate).toEqual([a.varianteGrafica]);
  const b = (await analizza(d))!;
  expect(b).not.toBeNull();
  await reagisci(d, b.idAlert, 'IGNORA');
  expect(await analizza(d)).not.toBeNull();
});

test('i punti si assegnano una volta al giorno per sito e tipo, anche dopo il riavvio del browser', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 10));
  const d = ambiente();
  const primo = await reagisci(d, (await analizza(d))!.idAlert, 'AZIONE');
  expect((primo as { deltaPunti: number }).deltaPunti).toBeGreaterThan(0);
  const punti = (await d.archivio.leggiStato()).puntiTotali;
  const riavviato = { ...d, sessione: memoria() };
  expect(await reagisci(riavviato, (await analizza(riavviato))!.idAlert, 'AZIONE')).toMatchObject({ deltaPunti: 0 });
  const s = await d.archivio.leggiStato();
  expect(s.puntiTotali).toBe(punti);
  expect(s.eventi).toHaveLength(2);
  expect(JSON.stringify(s)).not.toContain('sito.test');
  // il giorno dopo lo stesso sito torna a valere
  vi.setSystemTime(new Date(2026, 11, 17, 9));
  const domani = await reagisci(riavviato, (await analizza(riavviato))!.idAlert, 'AZIONE');
  expect((domani as { deltaPunti: number }).deltaPunti).toBeGreaterThan(0);
  expect((await d.archivio.leggiStato()).premiati).toHaveLength(1);
  vi.useRealTimers();
});

test('la reazione viene registrata anche dopo la sospensione del service worker', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  const riavviato = { ...d, sessione: d.sessione };
  const r = await reagisci(riavviato, a.idAlert, 'AZIONE');
  expect(r).toMatchObject({ comando: { tipo: 'VAI', url: 'https://sito.test/pagina' } });
  const s = await d.archivio.leggiStato();
  expect(s.eventi).toHaveLength(1);
  expect(s.eventi[0]).toMatchObject({ latenzaMTVD: 1, durataMDA: 0.5, esito: 'AZIONE_CORRETTIVA' });
  expect(await reagisci(d, a.idAlert, 'AZIONE')).toBeNull();
});

test('senza HTTPS disponibile la pagina resta e lo si dice', async () => {
  const d = ambiente({ rispondeHttps: async () => false });
  const a = (await analizza(d))!;
  expect(await reagisci(d, a.idAlert, 'AZIONE')).toMatchObject({ comando: { tipo: 'NIENTE_HTTPS' } });
});

const scheda = { url: 'http://sito.test/pagina', scheda: 7 };
async function passaAdHttps(d: Dipendenze) {
  const a = (await gestisciMessaggioPagina({ tipo: 'ANALIZZA', c }, scheda, d)) as AlertContestuale;
  await gestisciMessaggioPagina({ tipo: 'REAZIONE', idAlert: a.idAlert, t0: 0, r: { scelta: 'AZIONE', tFocus: 1, tClick: 2 } }, scheda, d);
}
const arriva = (d: Dipendenze, url: string) => gestisciMessaggioPagina({ tipo: 'ANALIZZA', c }, { url, scheda: 7 }, d);

test('arrivati in HTTPS nella stessa scheda, anche su un altro host: conferma una sola volta', async () => {
  const d = ambiente();
  await passaAdHttps(d);
  expect(await arriva(d, 'https://www.sito.test/pagina')).toMatchObject({ suHttps: true });
  expect(await arriva(d, 'https://www.sito.test/pagina')).toBeNull();
});

test('il sito riporta su HTTP: lo si dice', async () => {
  const d = ambiente();
  await passaAdHttps(d);
  expect(await arriva(d, 'http://altro.sito.test/')).toMatchObject({ suHttps: false });
});

test('una conferma rimasta in sospeso scade dopo 30 secondi', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const d = ambiente();
  await passaAdHttps(d);
  vi.advanceTimersByTime(30_001);
  expect(await arriva(d, 'https://sito.test/pagina')).toBeNull();
  vi.useRealTimers();
});

test('falso allarme: niente evento né punti, il sito non viene più segnalato', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  await reagisci(d, a.idAlert, 'FALSO_ALLARME');
  const s = await d.archivio.leggiStato();
  expect(s.eventi).toHaveLength(0);
  expect(s.puntiTotali).toBe(0);
  expect(JSON.stringify(s)).not.toContain('sito.test');
  expect(await analizza(d)).toBeNull();
});

test('lo stato salvato non contiene indirizzi', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  await gestisciMessaggioPagina({ tipo: 'MOSTRATO', idAlert: a.idAlert }, mittente, d);
  await reagisci(d, a.idAlert, 'IGNORA');
  expect(JSON.stringify(await d.archivio.leggiStato())).not.toContain('sito.test');
});

test('lista nera: minaccia dinamica', async () => {
  const d = ambiente({ lista: { contiene: async (h) => h === 'sito.test' } });
  expect((await analizza(d))!.minaccia.tipo).toBe(TipoMinaccia.MINACCIA_DINAMICA);
});

test('consenso: rifiuto premiato una volta, accettazione con traccianti genera l’avviso', async () => {
  const sicuro = { url: 'https://negozio.test/' };
  const d = ambiente({ cookie: cookieFinti([{ name: 'IDE', domain: '.doubleclick.net', path: '/', secure: true }]) });
  const invia = (scelta: 'RIFIUTA' | 'ACCETTA_TUTTO', risorse: string[]) =>
    gestisciMessaggioPagina({ tipo: 'CONSENSO', scelta, c, risorse }, sicuro, d);
  expect(await invia('RIFIUTA', [])).toMatchObject({ deltaPunti: 10 });
  expect(await invia('RIFIUTA', [])).toBeNull();
  d.sessione = memoria();
  expect(await invia('RIFIUTA', [])).toBeNull();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 86_400_000);
  expect(await invia('RIFIUTA', [])).toMatchObject({ deltaPunti: 10 });
  vi.useRealTimers();
  const a = (await invia('ACCETTA_TUTTO', ['ad.doubleclick.net'])) as AlertContestuale;
  expect(a.minaccia.tipo).toBe(TipoMinaccia.COOKIE_TRACCIAMENTO);
  expect(a.innesco).toBeDefined();
});

test('minaccia grave: il falso allarme vale solo per la sessione', async () => {
  const d = ambiente({ lista: { contiene: async () => true } });
  const a = (await analizza(d))!;
  await reagisci(d, a.idAlert, 'FALSO_ALLARME');
  expect((await d.archivio.leggiStato()).sitiFidati).toEqual([]);
  expect(await analizza(d)).toBeNull();
  expect(await analizza({ ...d, sessione: memoria() })).not.toBeNull();
});

test('minaccia grave senza risposta: l’avviso ricompare', async () => {
  const d = ambiente({ lista: { contiene: async () => true } });
  const a = (await analizza(d))!;
  await gestisciMessaggioPagina({ tipo: 'MOSTRATO', idAlert: a.idAlert }, mittente, d);
  expect(await analizza(d)).not.toBeNull();
});

test('il falso allarme su un avviso lieve non spegne lista nera e phishing', async () => {
  const d = ambiente();
  await reagisci(d, (await analizza(d))!.idAlert, 'FALSO_ALLARME');
  const poi = { ...d, sessione: memoria(), lista: { contiene: async () => true } };
  expect((await analizza(poi))!.minaccia.tipo).toBe(TipoMinaccia.MINACCIA_DINAMICA);
});

test('campo password comparso dopo: l’avviso HTTP ritorna con gravità maggiore', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  await reagisci(d, a.idAlert, 'IGNORA');
  const conPassword = () => gestisciMessaggioPagina({ tipo: 'ANALIZZA', c: { ...c, haCampoPassword: true } }, mittente, d);
  const b = (await conPassword()) as AlertContestuale;
  expect(b.minaccia.gravita).toBe(2);
});

test('«torna indietro» senza cronologia: si chiude la scheda del mittente', async () => {
  const chiuse: number[] = [];
  const d = ambiente({ chiudiScheda: async (id) => void chiuse.push(id) });
  await gestisciMessaggioPagina({ tipo: 'CHIUDI' }, { url: 'http://sito.test/', scheda: 7 }, d);
  expect(chiuse).toEqual([7]);
});

test('quando i punti cambiano si aggiorna subito la classifica', async () => {
  let invii = 0;
  const d = ambiente({ puntiCambiati: () => void invii++ });
  await reagisci(d, (await analizza(d))!.idAlert, 'AZIONE');
  expect(invii).toBe(1);
  // stesso sito, stesso giorno: nessun punto, nessun invio
  await reagisci(d, (await analizza(d))!.idAlert, 'AZIONE');
  expect(invii).toBe(1);
});
