import { gestisciBridge } from '../src/sw/bridge';
import { ArchivioLocaleChrome } from '../src/sw/archivio-locale';
import { chiaveProva, memoria } from './supporto';

const APP = 'http://localhost:5173';
function ponte() {
  const archivio = new ArchivioLocaleChrome(memoria(), chiaveProva());
  const g = async (r: unknown, origine = APP) => (await gestisciBridge(r, origine, { archivio, appOrigin: APP })) as any;
  return { g, archivio };
}

test('rifiuta origini estranee e messaggi con campi in più', async () => {
  const { g } = ponte();
  expect(await g({ tipo: 'PING' }, 'https://cattivo.example')).toEqual({ ok: false, errore: 'ORIGINE' });
  expect(await g({ tipo: 'PING', extra: 1 })).toEqual({ ok: false, errore: 'SCHEMA' });
  expect(await g({ tipo: 'CANCELLA_TUTTO' })).toEqual({ ok: false, errore: 'SCHEMA' });
});

test('missioni: blocco, quiz errato, punti una sola volta', async () => {
  const { g } = ponte();
  expect(await g({ tipo: 'COMPLETA_MISSIONE', idModulo: 'https-2', risposte: [1, 0] })).toMatchObject({ errore: 'MISSIONE_BLOCCATA' });
  expect(await g({ tipo: 'COMPLETA_MISSIONE', idModulo: 'https-1', risposte: [2, 2] })).toMatchObject({ errore: 'QUIZ_ERRATO' });
  expect(await g({ tipo: 'COMPLETA_MISSIONE', idModulo: 'https-1', risposte: [0, 1] })).toEqual({ ok: true, dati: { punti: 20 } });
  const r = await g({ tipo: 'GET_RIEPILOGO' });
  expect(r.dati).toMatchObject({ punti: 20, streak: 1, postura: null, missioniCompletate: ['https-1'], syncAttiva: false });
});

test('il profilo locale si lega a un account', async () => {
  const { g } = ponte();
  await g({ tipo: 'COMPLETA_MISSIONE', idModulo: 'https-1', risposte: [0, 1] });
  expect((await g({ tipo: 'COLLEGA_ACCOUNT', idUtente: 'u1', azzera: false })).ok).toBe(true);
  expect(await g({ tipo: 'COLLEGA_ACCOUNT', idUtente: 'u2', azzera: false })).toMatchObject({ errore: 'ACCOUNT_DIVERSO' });
  expect((await g({ tipo: 'COLLEGA_ACCOUNT', idUtente: 'u2', azzera: true })).ok).toBe(true);
  expect((await g({ tipo: 'GET_RIEPILOGO' })).dati.punti).toBe(0);
});

test('l’esportazione non contiene token né siti fidati', async () => {
  const { g, archivio } = ponte();
  await archivio.aggiornaStato((s) => void s.sitiFidati.push('abc123'));
  await g({ tipo: 'ATTIVA_SYNC', token: 'token-segreto-0123456789' });
  const testo = JSON.stringify(await g({ tipo: 'ESPORTA' }));
  expect(testo).not.toContain('token-segreto');
  expect(testo).not.toContain('abc123');
});

test('il cambio di modalità parte subito verso il server, se si condivide', async () => {
  const archivio = new ArchivioLocaleChrome(memoria(), chiaveProva());
  const invio = vi.fn();
  const g = (r: unknown) => gestisciBridge(r, APP, { archivio, appOrigin: APP, dopoAttivazioneSync: invio });
  const privata = { tipo: 'IMPOSTA_MODALITA', modalita: 'PRIVATA', penalitaAttive: false };
  await g(privata);
  expect(invio).not.toHaveBeenCalled();
  await g({ tipo: 'ATTIVA_SYNC', token: 'token-segreto-0123456789' });
  await g(privata);
  expect(invio).toHaveBeenCalledTimes(2);
});
