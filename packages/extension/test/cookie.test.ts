// @vitest-environment jsdom
import { TRACCIANTI } from '../src/dati/traccianti';
import { classificaPulsante, osservaConsenso } from '../src/content/consenso';
import { cancellaTraccianti, contaTraccianti } from '../src/sw/cookie';
import { cookieFinti } from './supporto';

test.each([
  ['Accetta tutti', 'ACCETTA_TUTTO'],
  ['  Accept all cookies ', 'ACCETTA_TUTTO'],
  ['Rifiuta', 'RIFIUTA'],
  ['Continua senza accettare', 'RIFIUTA'],
  ['Solo necessari', 'SOLO_NECESSARI'],
  ['Accetta solo i necessari', 'SOLO_NECESSARI'],
  ['Accetta il regalo', null],
  ['Acquista', null],
])('classifica «%s»', (testo, atteso) => {
  expect(classificaPulsante(testo)).toBe(atteso);
});

test('osserva solo i pulsanti dentro un riquadro che parla di cookie', () => {
  document.body.innerHTML =
    '<form><button id="a">Accetta</button></form>' +
    '<div><p>Usiamo i cookie</p><button id="b"><span>Rifiuta</span></button></div>' +
    '<footer>Cookie policy</footer>';
  const scelte: string[] = [];
  osservaConsenso(document, (s) => scelte.push(s));
  document.querySelector<HTMLElement>('#a')!.click();
  document.querySelector<HTMLElement>('#b span')!.click();
  expect(scelte).toEqual(['RIFIUTA']);
});

test('conta per dominio e per nome, senza falsi positivi', () => {
  expect(contaTraccianti([{ domain: '.doubleclick.net' }, { domain: 'esempio.it' }, { domain: 'nondoubleclick.net' }])).toBe(1);
  expect(contaTraccianti([{ domain: 'esempio.it', name: '_ga' }, { domain: 'esempio.it', name: 'sessione' }])).toBe(1);
});

test('cancella solo i traccianti dei domini contattati e di prima parte', async () => {
  const api = cookieFinti([
    { name: 'IDE', domain: '.doubleclick.net', path: '/', secure: true },
    { name: '_ga', domain: '.negozio.test', path: '/', secure: false },
    { name: 'sessione', domain: 'negozio.test', path: '/', secure: false },
    { name: 'x', domain: '.criteo.com', path: '/', secure: true },
  ]);
  expect(await cancellaTraccianti(api, 'https://negozio.test/', ['ad.doubleclick.net'])).toBe(2);
  expect(api.elenco.map((c) => c.name)).toEqual(['sessione', 'x']);
});

test('non tocca le sessioni di accesso di social e siti che sono anche traccianti', async () => {
  const sessione = (domain: string) => ({ name: 'sessione', domain, path: '/', secure: true });
  const api = cookieFinti(['.facebook.com', '.linkedin.com', '.bing.com'].map(sessione));
  await cancellaTraccianti(api, 'https://negozio.test/', ['www.facebook.com', 'px.ads.linkedin.com', 'bat.bing.com']);
  expect(api.elenco).toHaveLength(3);
  const proprio = cookieFinti([sessione('.hotjar.com'), { name: '_ga', domain: '.hotjar.com', path: '/', secure: true }]);
  await cancellaTraccianti(proprio, 'https://app.hotjar.com/', ['script.hotjar.com']);
  expect(proprio.elenco.map((c) => c.name)).toEqual(['sessione']);
});

test('nessun dominio su cui si accede con un account è tra quelli da svuotare', () => {
  for (const d of ['newrelic.com', 'hotjar.com', 'mixpanel.com', 'amplitude.com', 'fullstory.com', 'criteo.com', 'taboola.com', 'outbrain.com'])
    expect(TRACCIANTI).not.toContain(d);
});
