import { creaMailer } from '../src/mail';

test('nel pacchetto locale il link della posta si apre da solo', async () => {
  const aperti: string[] = [];
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const env = { APRI_LINK: '1', APP_ORIGIN: 'http://localhost:4747' };
  await creaMailer(env, (u) => aperti.push(u)).invia('a@b.it', 'Conferma', 'Apri http://localhost:4747/verifica?token=ab-_1\nGrazie');
  expect(aperti).toEqual(['http://localhost:4747/verifica?token=ab-_1']);
  // indirizzi estranei mai; senza APRI_LINK niente
  await creaMailer(env, (u) => aperti.push(u)).invia('a@b.it', 'x', 'http://altro.example/x');
  await creaMailer({ APP_ORIGIN: env.APP_ORIGIN }, (u) => aperti.push(u)).invia('a@b.it', 'x', 'http://localhost:4747/y');
  expect(aperti).toHaveLength(1);
  vi.restoreAllMocks();
});
