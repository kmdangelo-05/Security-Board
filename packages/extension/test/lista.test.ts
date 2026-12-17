import { ListaMinacce } from '../src/sw/lista-minacce';
import { memoria } from './supporto';

const righe = Array.from({ length: 2000 }, (_, i) => `cattivo${i}.test`).join('\n');
const risposta = (corpo: string, status = 200) => (async () => new Response(corpo, { status })) as typeof fetch;

test('scarica, cerca con e senza www', async () => {
  const l = new ListaMinacce(memoria(), risposta(righe));
  expect(await l.contiene('cattivo0.test')).toBe(false);
  expect(await l.aggiorna()).toBe(true);
  expect(await l.contiene('www.cattivo0.test')).toBe(true);
  expect(await l.contiene('CATTIVO1999.test')).toBe(true);
  expect(await l.contiene('buono.test')).toBe(false);
});

test.each([
  ['errore del server', risposta('', 500)],
  ['rete assente', (async () => { throw new TypeError('offline'); }) as typeof fetch],
  ['file troncato', risposta('solo.test\n')],
])('%s: la lista precedente resta', async (_, rotto) => {
  const deposito = memoria();
  await new ListaMinacce(deposito, risposta(righe)).aggiorna();
  const l = new ListaMinacce(deposito, rotto);
  expect(await l.aggiorna()).toBe(false);
  expect(await l.contiene('cattivo5.test')).toBe(true);
});
