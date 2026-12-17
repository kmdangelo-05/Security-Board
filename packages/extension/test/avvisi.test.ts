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

test('un avviso per sito e tipo a sessione, dopo che è stato mostrato', async () => {
  const d = ambiente();
  const a = (await analizza(d))!;
  expect(a.minaccia.tipo).toBe(TipoMinaccia.ASSENZA_HTTPS);
  await gestisciMessaggioPagina({ tipo: 'MOSTRATO', idAlert: a.idAlert }, mittente, d);
  expect(await analizza(d)).toBeNull();
  expect((await d.archivio.leggiStato()).storicoTemplate).toEqual([a.varianteGrafica]);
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

test('senza HTTPS disponibile si torna indietro', async () => {
  const d = ambiente({ rispondeHttps: async () => false });
  const a = (await analizza(d))!;
  expect(await reagisci(d, a.idAlert, 'AZIONE')).toMatchObject({ comando: { tipo: 'INDIETRO' } });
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
  await gestisciMessaggioPagina({ tipo: 'MOSTRATO', idAlert: b.idAlert }, mittente, d);
  expect(await conPassword()).toBeNull();
  expect(await analizza(d)).toBeNull();
});
