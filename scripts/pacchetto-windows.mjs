// Crea dist/SecurityBoard-Windows.zip: tutto compreso, l'utente non digita comandi. Uso: npm run pacchetto:windows
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const radice = join(import.meta.dirname, '..');
const ORIGINE = 'http://localhost:4747';
const fuori = join(radice, 'dist', 'SecurityBoard');
const sistema = join(fuori, 'sistema');
const npm = (env) => execFileSync('npm', ['run', 'build'], { cwd: radice, env: { ...process.env, ...env }, stdio: 'inherit' });

async function scarica(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

// node.exe della stessa versione usata qui, controllato con l'impronta pubblicata
const base = `https://nodejs.org/dist/${process.version}`;
const cache = join(radice, 'dist', `node-${process.version}.exe`);
mkdirSync(join(radice, 'dist'), { recursive: true });
const impronte = (await scarica(`${base}/SHASUMS256.txt`)).toString();
const attesa = impronte.split('\n').find((r) => r.endsWith('  win-x64/node.exe'))?.split(' ')[0];
const eseguibile = existsSync(cache) ? readFileSync(cache) : await scarica(`${base}/win-x64/node.exe`);
if (createHash('sha256').update(eseguibile).digest('hex') !== attesa) throw new Error('node.exe: impronta errata');
writeFileSync(cache, eseguibile);

rmSync(fuori, { recursive: true, force: true });
mkdirSync(sistema, { recursive: true });
try {
  npm({ APP_ORIGIN: ORIGINE, API_URL: ORIGINE, LISTA_PROVA: ',', VITE_LOCALE: '1' });
  cpSync(join(radice, 'packages/extension/dist'), join(fuori, 'estensione'), { recursive: true });
  cpSync(join(radice, 'apps/web/dist'), join(sistema, 'web'), { recursive: true });
  await build({
    entryPoints: [join(radice, 'apps/server/src/main.ts')],
    outfile: join(sistema, 'server.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  });
} finally {
  npm({}); // le cartelle dist tornano quelle di sviluppo
}

writeFileSync(join(sistema, 'node.exe'), eseguibile);
for (const f of ['avvia.mjs', 'chiudi.mjs']) cpSync(join(radice, 'pacchetto-locale', f), join(sistema, f));
for (const f of ['Avvia Security Board.vbs', 'Chiudi Security Board.vbs', 'LEGGIMI.txt'])
  cpSync(join(radice, 'pacchetto-locale', f), join(fuori, f));

const zip = join(radice, 'dist', 'SecurityBoard-Windows.zip');
rmSync(zip, { force: true });
execFileSync('zip', ['-qr', zip, 'SecurityBoard'], { cwd: join(radice, 'dist') });
console.log(`Pacchetto pronto: ${zip}`);
