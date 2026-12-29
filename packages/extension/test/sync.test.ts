import { EsitoReazione, PacchettoKPI, SyncPayload } from '@sb/core';
import { ArchivioLocaleChrome } from '../src/sw/archivio-locale';
import { componiPayload, inviaMetriche } from '../src/sw/sync';
import { chiaveProva, memoria } from './supporto';

const API = 'http://localhost:3000';
async function archivio(attiva: boolean) {
  const a = new ArchivioLocaleChrome(memoria(), chiaveProva());
  await a.salvaEventoSenzaURL(new PacchettoKPI(2, 1, EsitoReazione.AZIONE_CORRETTIVA, '2026-12-16'));
  if (attiva) await a.aggiornaStato((s) => void (s.sync = { attiva: true, token: 'token-di-prova-123456', ultimoInvio: null }));
  return a;
}
const rispondi = (status: number) => vi.fn(async () => new Response(null, { status })) as unknown as typeof fetch;

test('senza consenso non parte nessuna richiesta', async () => {
  const spia = rispondi(204);
  expect(await inviaMetriche(await archivio(false), spia, API)).toBe(0);
  expect(spia).not.toHaveBeenCalled();
});

test('il contenuto inviato rispetta lo schema stretto', async () => {
  const a = await archivio(true);
  const p = componiPayload(await a.leggiStato(), new Date(2026, 11, 16));
  expect(SyncPayload.safeParse(p).success).toBe(true);
  const spia = rispondi(204);
  expect(await inviaMetriche(a, spia, API)).toBe(204);
  expect((await a.leggiStato()).sync.ultimoInvio).not.toBeNull();
});

test('401 disattiva la sincronizzazione; offline i dati restano', async () => {
  const a = await archivio(true);
  const offline = (async () => { throw new TypeError('offline'); }) as typeof fetch;
  expect(await inviaMetriche(a, offline, API)).toBe(0);
  expect((await a.leggiStato()).sync.attiva).toBe(true);
  expect(await inviaMetriche(a, rispondi(401), API)).toBe(401);
  expect((await a.leggiStato()).sync).toEqual({ attiva: false, token: null, ultimoInvio: null });
  expect((await a.leggiStato()).eventi).toHaveLength(1);
});

test('al primo invio recupera i punti online invece di sovrascriverli', async () => {
  const a = await archivio(true);
  const inviati: { punti: number; streak: number }[] = [];
  const server = (async (_: string, o: RequestInit) => {
    if (o.method !== 'POST') return Response.json({ punti: 340, streak: 4 });
    inviati.push(JSON.parse(o.body as string));
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
  expect(await inviaMetriche(a, server, API)).toBe(204);
  expect(inviati[0]).toMatchObject({ punti: 340, streak: 4 });
  expect((await a.leggiStato()).puntiTotali).toBe(340);
});

test('se la lettura fallisce non invia nulla', async () => {
  const spia = rispondi(500);
  expect(await inviaMetriche(await archivio(true), spia, API)).toBe(500);
  expect(spia).toHaveBeenCalledTimes(1);
});

test('dopo una reinstallazione tornano missioni, badge, modalità e serie', async () => {
  const a = await archivio(true);
  const server = (async (_: string, o: RequestInit) =>
    o.method === 'POST'
      ? new Response(null, { status: 204 })
      : Response.json({
          punti: 200, streak: 5, competitiva: true,
          profilo: { missioni: ['modulo-a'], badge: ['PRIMA_AZIONE'], ultimoGiorno: '2026-12-28', penalita: true },
        })) as unknown as typeof fetch;
  await inviaMetriche(a, server, API);
  expect(await a.leggiStato()).toMatchObject({
    puntiTotali: 200, streakGiorni: 5, ultimoGiornoAttivo: '2026-12-28', missioniCompletate: ['modulo-a'],
    badge: ['PRIMA_AZIONE'], modalita: 'COMPETITIVA', penalitaAttive: true,
  });
});
