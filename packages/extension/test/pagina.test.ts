// @vitest-environment jsdom
import { MinacciaRilevata, MotorePolimorfico, TipoMinaccia } from '@sb/core';
import { estraiCaratteristiche } from '../src/content/estrai';
import { avvia } from '../src/content/main';
import { mostraAvviso, type RispostaAvviso } from '../src/content/overlay';

const loc = { hostname: 'esempio.test' };

beforeEach(() => {
  document.documentElement.innerHTML = '<head></head><body></body>';
});

test('estrazione limitata e veloce, senza il contenuto degli script', () => {
  document.body.innerHTML =
    '<script>var segreto = 1</script><p>Ciao</p>' +
    Array.from({ length: 5000 }, (_, i) => `<a href="https://h${i}.test/">voce</a>`).join('') +
    '<form action="https://altro.test/x"><input type="password"></form>';
  const inizio = performance.now();
  const c = estraiCaratteristiche(document, loc);
  expect(performance.now() - inizio).toBeLessThan(50);
  expect(c.link).toHaveLength(200);
  expect(c.testoVisibile).not.toContain('segreto');
  expect(c.testoVisibile.length).toBeLessThanOrEqual(20000);
  expect(c.haCampoPassword).toBe(true);
  expect(c.hostAzioniPassword).toEqual(['altro.test']);
});

function apriAvviso() {
  let radice!: ShadowRoot;
  const originale = Element.prototype.attachShadow;
  const spia = vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, o) {
    return (radice = originale.call(this, o));
  });
  const risposte: RispostaAvviso[] = [];
  let ora = 0;
  const alert = new MotorePolimorfico().gestisciMinaccia(new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3), { storico: [], haModulo: false });
  alert.testoScheda = '<img src=x onerror=alert(1)>';
  mostraAvviso(document, alert, (r) => risposte.push(r), () => ora);
  spia.mockRestore();
  return { radice, risposte, alert, avanza: (ms: number) => (ora += ms) };
}

test('clic senza hover: tFocus coincide con tClick, il testo non diventa HTML', () => {
  const { radice, risposte, alert, avanza } = apriAvviso();
  expect(radice.textContent).toContain(alert.messaggio);
  expect(radice.querySelector('.messaggio img, .scheda img')).toBeNull();
  avanza(700);
  radice.querySelector<HTMLButtonElement>('[data-scelta="AZIONE"]')!.click();
  expect(risposte).toEqual([{ scelta: 'AZIONE', tFocus: 700, tClick: 700 }]);
});

test('il primo passaggio del puntatore fissa tFocus', () => {
  const { radice, risposte, avanza } = apriAvviso();
  avanza(300);
  radice.querySelector('[role="alertdialog"]')!.dispatchEvent(new Event('pointerenter'));
  avanza(500);
  radice.querySelector<HTMLButtonElement>('[data-scelta="IGNORA"]')!.click();
  expect(risposte).toEqual([{ scelta: 'IGNORA', tFocus: 300, tClick: 800 }]);
});

test('campo password inserito dopo il caricamento: nuova analisi, una sola volta', async () => {
  const inviati: any[] = [];
  avvia(document, loc, async (m) => void inviati.push(m));
  await vi.waitFor(() => expect(inviati).toHaveLength(1));
  document.body.innerHTML = '<input type="password">';
  await vi.waitFor(() => expect(inviati).toHaveLength(2));
  expect(inviati[1].c.haCampoPassword).toBe(true);
  document.body.innerHTML = '<input type="password"><input type="password">';
  await new Promise((r) => setTimeout(r, 400));
  expect(inviati).toHaveLength(2);
});

test('se la pagina rimuove l’avviso, viene reinserito; dopo la risposta no', async () => {
  const { radice } = apriAvviso();
  const host = radice.host;
  host.remove();
  await vi.waitFor(() => expect(host.isConnected).toBe(true));
  radice.querySelector<HTMLButtonElement>('[data-scelta="IGNORA"]')!.click();
  await new Promise((r) => setTimeout(r, 50));
  expect(host.isConnected).toBe(false);
});

const avvisoAllInvio = () => ({
  ...new MotorePolimorfico().gestisciMinaccia(new MinacciaRilevata(TipoMinaccia.ASSENZA_HTTPS, 2), { storico: [], haModulo: false }),
  innesco: 'INVIO_MODULO' as const,
});
function spiaRiquadri() {
  const radici: ShadowRoot[] = [];
  const originale = Element.prototype.attachShadow;
  vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, o) {
    const r = originale.call(this, o);
    radici.push(r);
    return r;
  });
  return radici;
}
const invio = (form: HTMLFormElement) => {
  const ev = new Event('submit', { bubbles: true, cancelable: true });
  form.dispatchEvent(ev);
  return ev.defaultPrevented;
};

test('all’invio si ferma solo il modulo con la password, e poi parte comunque', async () => {
  document.body.innerHTML = '<form id="cerca"><input></form><form id="accesso"><input type="password"></form>';
  const radici = spiaRiquadri();
  const [cerca, accesso] = document.querySelectorAll('form') as unknown as [HTMLFormElement, HTMLFormElement];
  const spedisci = vi.spyOn(accesso, 'requestSubmit').mockImplementation(() => {});
  let analisi = 0;
  avvia(document, loc, (m) => {
    if (m.tipo === 'ANALIZZA') return Promise.resolve(analisi++ ? null : avvisoAllInvio());
    // estensione aggiornata a pagina aperta: la chiamata lancia subito
    throw new Error('Extension context invalidated');
  });
  await new Promise((r) => setTimeout(r, 20));
  expect(invio(cerca)).toBe(false);
  expect(invio(accesso)).toBe(true);
  radici.at(-1)!.querySelector<HTMLButtonElement>('[data-scelta="IGNORA"]')!.click();
  await vi.waitFor(() => expect(spedisci).toHaveBeenCalled());
  vi.restoreAllMocks();
});

test('senza un modulo da inviare l’avviso compare al focus', async () => {
  document.body.innerHTML = '<input type="password">';
  const radici = spiaRiquadri();
  avvia(document, loc, async (m) => (m.tipo === 'ANALIZZA' ? avvisoAllInvio() : null));
  await new Promise((r) => setTimeout(r, 20));
  document.querySelector('input')!.focus();
  expect(radici).toHaveLength(1);
  vi.restoreAllMocks();
});

test('campo password ricomparso dopo un cambio di schermata: nuova analisi', async () => {
  const inviati: unknown[] = [];
  avvia(document, loc, async (m) => void inviati.push(m));
  const passo = async (html: string, attese: number) => {
    document.body.innerHTML = html;
    await new Promise((r) => setTimeout(r, 300));
    expect(inviati).toHaveLength(attese);
  };
  await passo('<input type="password">', 2);
  await passo('<p>area riservata</p>', 2);
  await passo('<input type="password">', 3);
});

test('nella stessa pagina l’avviso già risposto non si ripete e l’invio non viene bloccato', async () => {
  document.body.innerHTML = '<form><input type="password"></form>';
  const radici = spiaRiquadri();
  const form = document.querySelector('form')!;
  vi.spyOn(form, 'requestSubmit').mockImplementation(() => {});
  avvia(document, loc, async (m) => (m.tipo === 'ANALIZZA' ? avvisoAllInvio() : null));
  await new Promise((r) => setTimeout(r, 20));
  expect(invio(form)).toBe(true);
  radici.at(-1)!.querySelector<HTMLButtonElement>('[data-scelta="IGNORA"]')!.click();
  // il campo ricompare: nuova analisi, stessa minaccia
  form.innerHTML = '';
  await new Promise((r) => setTimeout(r, 300));
  form.innerHTML = '<input type="password">';
  await new Promise((r) => setTimeout(r, 300));
  expect(invio(form)).toBe(false);
  expect(radici).toHaveLength(1);
  vi.restoreAllMocks();
});

test('scheda senza cronologia: «torna indietro» la chiude, non la svuota', async () => {
  const inviati: any[] = [];
  const radici = spiaRiquadri();
  let analisi = 0;
  avvia(document, loc, async (m) => {
    inviati.push(m);
    if (m.tipo === 'ANALIZZA') return analisi++ ? null : { ...avvisoAllInvio(), innesco: 'CARICAMENTO' };
    return m.tipo === 'REAZIONE' ? { deltaPunti: 10, comando: { tipo: 'INDIETRO' } } : null;
  });
  await vi.waitFor(() => expect(radici.length).toBeGreaterThan(0));
  radici[0]!.querySelector<HTMLButtonElement>('[data-scelta="AZIONE"]')!.click();
  await vi.waitFor(() => expect(inviati.some((m) => m.tipo === 'CHIUDI')).toBe(true), { timeout: 2000 });
});
