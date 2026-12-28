import { execSync, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from '@playwright/test';

const RADICE = resolve(import.meta.dirname, '..');
export const APP = 'http://localhost:4181';
const PORTA_SERVER = 4182;
const PORTA_PAGINE = 4180;
export const pagina = (host: string, percorso = '/') => `http://${host}:${PORTA_PAGINE}${percorso}`;

const documento = (corpo: string) => `<!doctype html><meta charset="utf-8"><title>prova</title><body>${corpo}</body>`;
const PAGINE: Record<string, string> = {
  '/': '<h1>Notizie di oggi</h1><p>Testo qualunque.</p>',
  '/truffa': '<h1>Il tuo account sarà sospeso</h1><p>SEGRETO-DELLA-PAGINA: verifica subito.</p><form><input type="password"></form>',
  '/cookie': `<h1>Negozio</h1><div><p>Usiamo i cookie.</p><button onclick="document.cookie='_ga=1; path=/'; this.remove()">Accetta tutto</button></div>`,
  '/grande': Array.from({ length: 5000 }, (_, i) => `<p>riga <a href="/x${i}">collegamento ${i}</a></p>`).join(''),
};

/** Registro di tutto ciò che arriva al server: serve a controllare la privacy. */
export const richieste: string[] = [];
export let posta = '';

export async function avviaAmbiente() {
  execSync('npm run build', { cwd: RADICE, env: { ...process.env, APP_ORIGIN: APP, API_URL: APP }, stdio: 'pipe' });
  const cartella = mkdtempSync(join(tmpdir(), 'sb-e2e-'));

  const processo = spawn(process.execPath, [join(RADICE, 'apps/server/dist/main.js')], {
    env: {
      ...process.env,
      PORT: String(PORTA_SERVER),
      DB_PATH: join(cartella, 'sb.db'),
      APP_ORIGIN: APP,
      WEB_DIR: join(RADICE, 'apps/web/dist'),
    },
  });
  processo.stdout.on('data', (d) => (posta += d));
  processo.stderr.on('data', (d) => (posta += d));

  const proxy = createServer((req, res) => {
    const pezzi: Buffer[] = [];
    req.on('data', (d) => pezzi.push(d));
    req.on('end', () => {
      const corpo = Buffer.concat(pezzi);
      richieste.push(`${req.method} ${req.url} ${JSON.stringify(req.headers)} ${corpo}`);
      const su = request(
        { port: PORTA_SERVER, host: '127.0.0.1', method: req.method, path: req.url, headers: req.headers },
        (r) => {
          res.writeHead(r.statusCode!, r.headers);
          r.pipe(res);
        },
      );
      su.on('error', () => res.writeHead(502).end());
      su.end(corpo);
    });
  });
  const pagine = createServer((req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(documento(PAGINE[req.url!.split('?')[0]!] ?? ''));
  });
  const ascolta = (s: Server, porta: number) => new Promise<void>((ok) => s.listen(porta, ok));
  await Promise.all([ascolta(proxy, 4181), ascolta(pagine, PORTA_PAGINE)]);

  // aspetta che il server risponda (al massimo 30 secondi)
  for (let i = 0; ; i++) {
    try {
      await fetch(`http://127.0.0.1:${PORTA_SERVER}/api/me`);
      break;
    } catch {
      if (i === 150) throw new Error(`Il server non risponde:\n${posta}`);
      await new Promise((ok) => setTimeout(ok, 200));
    }
  }

  const estensione = join(RADICE, 'packages/extension/dist');
  const browser = await chromium.launchPersistentContext(join(cartella, 'profilo'), {
    channel: 'chromium',
    args: [
      `--disable-extensions-except=${estensione}`,
      `--load-extension=${estensione}`,
      // i domini di prova puntano qui; la lista pubblica non viene scaricata durante i test
      '--host-resolver-rules=MAP *.test 127.0.0.1, MAP raw.githubusercontent.com ~NOTFOUND',
    ],
  });
  if (!browser.serviceWorkers().length) await browser.waitForEvent('serviceworker');

  return {
    browser,
    async chiudi() {
      await browser.close();
      processo.kill();
      proxy.close();
      pagine.close();
    },
  };
}
export type Ambiente = Awaited<ReturnType<typeof avviaAmbiente>>;

interface Nodo {
  nodeId: number;
  nodeName: string;
  nodeValue: string;
  attributes?: string[];
  children?: Nodo[];
  shadowRoots?: Nodo[];
}

/** L'avviso vive in uno Shadow DOM chiuso: lo si legge e si clicca tramite il protocollo di debug. */
export async function riquadro(p: Page) {
  const cdp = await p.context().newCDPSession(p);
  const attributo = (n: Nodo, nome: string) => {
    const i = n.attributes?.indexOf(nome) ?? -1;
    return i < 0 ? '' : n.attributes![i + 1]!;
  };
  const trova = async (criterio: (n: Nodo) => boolean) => {
    const { root } = (await cdp.send('DOM.getDocument', { depth: -1, pierce: true })) as unknown as { root: Nodo };
    const pila: Nodo[] = [root];
    while (pila.length) {
      const n = pila.pop()!;
      if (criterio(n)) return n;
      pila.push(...(n.children ?? []), ...(n.shadowRoots ?? []));
    }
    return null;
  };
  const testo = (n: Nodo): string => (n.nodeName === '#text' ? n.nodeValue : (n.children ?? []).map(testo).join(''));

  return {
    async messaggio() {
      const n = await trova((x) => attributo(x, 'class') === 'messaggio');
      return n ? testo(n) : null;
    },
    async clic(scelta: 'AZIONE' | 'IGNORA' | 'FALSO_ALLARME' | 'INDIETRO' | 'RESTA') {
      const n = await trova((x) => attributo(x, 'data-scelta') === scelta);
      if (!n) throw new Error(`Pulsante ${scelta} assente`);
      await p.waitForTimeout(300); // fine della dissolvenza d'ingresso
      const { model } = await cdp.send('DOM.getBoxModel', { nodeId: n.nodeId });
      const q = model.content;
      await p.mouse.click((q[0]! + q[4]!) / 2, (q[1]! + q[5]!) / 2);
    },
  };
}
