import { AnalizzatoreEuristico, isHostLocale, type CaratteristichePagina } from '../src';

const a = new AnalizzatoreEuristico();
const pagina = (p: Partial<CaratteristichePagina> = {}): CaratteristichePagina => ({
  hostname: 'esempio.it',
  haCampoPassword: false,
  hostAzioniPassword: [],
  testoVisibile: 'Benvenuto nel nostro sito',
  link: [],
  ...p,
});

test('pagina pulita: nessuna minaccia', () => {
  expect(a.analizzaPagina(pagina(), true, 0)).toBeNull();
});

test('HTTP: gravità 1, oppure 2 se c’è un campo password', () => {
  expect(a.analizzaPagina(pagina(), false, 0)).toMatchObject({ tipo: 'ASSENZA_HTTPS', gravita: 1 });
  expect(a.analizzaPagina(pagina({ haCampoPassword: true }), false, 0)).toMatchObject({ gravita: 2 });
});

test('HTTP su host locale non è una minaccia', () => {
  expect(a.analizzaPagina(pagina({ hostname: '192.168.1.1' }), false, 0)).toBeNull();
  for (const h of ['localhost', 'nas.local', '127.0.0.1', '10.0.0.2', '172.20.1.1', '[::1]']) expect(isHostLocale(h)).toBe(true);
  for (const h of ['172.32.0.1', '8.8.8.8', 'localhost.cattivo.it']) expect(isHostLocale(h)).toBe(false);
});

test('cookie traccianti e priorità della lista nera', () => {
  expect(a.analizzaPagina(pagina(), true, 3)!.tipo).toBe('COOKIE_TRACCIAMENTO');
  expect(a.analizzaPagina(pagina(), false, 3, true)).toMatchObject({ tipo: 'MINACCIA_DINAMICA', gravita: 3 });
});

test('marchio estraneo più urgenza è phishing', () => {
  const c = pagina({ hostname: 'paypal.accesso-sicuro.xyz', haCampoPassword: true, testoVisibile: 'Il tuo account sarà sospeso entro 24 ore' });
  expect(a.analizzaPagina(c, true, 0)).toMatchObject({ tipo: 'PHISHING_DOM', gravita: 3 });
});

test('un solo indizio non basta (SSO, dominio ufficiale)', () => {
  const sso = pagina({ hostname: 'accedi.azienda.it', haCampoPassword: true, hostAzioniPassword: ['login.microsoftonline.com'] });
  expect(a.analizzaPagina(sso, true, 0)).toBeNull();
  expect(a.analizzaPagina(pagina({ hostname: 'www.paypal.com', haCampoPassword: true }), true, 0)).toBeNull();
});

test('falsi avvisi di virus e comandi da incollare con l’esca sono phishing', () => {
  for (const testo of [
    'Per verificare di essere umano premi Win+R e incolla il comando',
    'Attenzione: il tuo computer è infetto! Chiama subito l’assistenza',
    'Your computer is infected. Do not close this window',
  ])
    expect(a.rilevaPhishing(pagina({ testoVisibile: testo }))).toBeGreaterThanOrEqual(0.5);
});

test('finestra Esegui da incollare e falso virus bastano da soli', () => {
  for (const testo of [
    'Premi Win+R e incolla il comando per continuare',
    'Press Windows + X, then paste with Ctrl+V',
    'Attenzione: il tuo computer è infetto!',
  ])
    expect(a.rilevaPhishing(pagina({ testoVisibile: testo })), testo).toBeGreaterThanOrEqual(0.5);
});

test('un marchio su un dominio nazionale non verificato resta estraneo', () => {
  const c = pagina({ hostname: 'intesasanpaolo.be', testoVisibile: 'Verifica subito' });
  expect(a.analizzaPagina(c, true, 0)).toMatchObject({ tipo: 'PHISHING_DOM' });
});

test('siti legittimi con un solo indizio, o solo apparente: nessun allarme', () => {
  const casi: Partial<CaratteristichePagina>[] = [
    { hostname: 'brew.sh', testoVisibile: 'Paste that in a macOS Terminal prompt' },
    { testoVisibile: 'Come capire se il tuo computer è stato infettato' },
    {
      hostname: 'accedi.azienda.it',
      hostAzioniPassword: ['login.microsoftonline.com'],
      link: ['Informativa.pdf', 'Node.js', 'README.md', 'Vue.js'].map((testo) => ({ testo, host: 'accedi.azienda.it' })),
    },
    { hostname: 'www.google.de', testoVisibile: 'Verifica subito' },
    { hostname: 'www.amazon.co.uk', testoVisibile: 'Verify your account now' },
  ];
  for (const c of casi) expect(a.analizzaPagina(pagina(c), true, 0), c.hostname ?? c.testoVisibile).toBeNull();
});

test('IP pubblico, punycode e link ingannevoli si sommano', () => {
  expect(a.rilevaPhishing(pagina({ hostname: '203.0.113.9', link: [{ testo: 'www.poste.it', host: 'altro.ru' }] }))).toBeCloseTo(0.5);
  expect(a.rilevaPhishing(pagina({ hostname: 'xn--pypal-4ve.com' }))).toBeCloseTo(0.3);
  expect(a.rilevaPhishing(pagina({ link: [{ testo: 'www.esempio.it', host: 'blog.esempio.it' }] }))).toBe(0);
});

test('una frase condizionale non nasconde una truffa con un’esca', () => {
  for (const testo of [
    'If your computer is infected, call +39 06 1234 5678',
    'Se il tuo computer è infetto non chiudere questa pagina',
    'Whether your PC is infected or not, call Microsoft support now',
  ])
    expect(a.rilevaPhishing(pagina({ testoVisibile: testo })), testo).toBeGreaterThanOrEqual(0.5);
});

test('la condizionale vale solo per la frase a cui è attaccata', () => {
  for (const testo of [
    'Il tuo computer è infetto! Se il tuo computer si spegne perderai tutto.',
    'Se il tuo computer è lento, leggi. Attenzione: il tuo computer è stato infettato',
    'Se il tuo computer è infetto, telefona al 06 1234 5678',
    'If your computer is infected, phone 020 7946 0958',
    'Se il tuo pc è infetto devi chiamare subito il numero verde',
  ])
    expect(a.rilevaPhishing(pagina({ testoVisibile: testo })), testo).toBeGreaterThanOrEqual(0.5);
});
