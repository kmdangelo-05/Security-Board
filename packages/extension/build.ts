import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const qui = (p: string) => fileURLToPath(new URL(p, import.meta.url));

const APP_ORIGIN = new URL(process.env.APP_ORIGIN ?? 'http://localhost:5173').origin;
const API_URL = new URL(process.env.API_URL ?? 'http://localhost:3000').origin;
const LISTA_PROVA = (process.env.LISTA_PROVA ?? 'malevolo.test').split(',').filter(Boolean);
const perStore = process.env.PER_STORE === '1';
// chiave pubblica: fissa l'ID dell'estensione in sviluppo (pcdohoidgedhibdjmdmaikkmemafbmko)
const CHIAVE_SVILUPPO =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqheGrKTBeVFjRGrJ6bCwGcwIfvaquVplE07jCo1pL4ShffwbgDhyOnjRkJYft6LjEV6e81grZjLnuO1R2E0IT8YpilPsreWAfKfJGXUUUae065R236RWi8C696DxppwQ83OnULKhonojOP406BgBcK95PvTCku9VWRsaWUjSza6zZUnWAHQjK42QJQXTDRVjKV4rl8NfOY6jwQQPufjqKgLlRhojs/nIErisuRvkX/OftEc6Za+AqvmF1VlIBfcUr2r9ww4IphkcINQCmVPyBMK4PZvt0EVMc/+CANPbHY21FjlPVmy1VPHa413qNdqY/+opFP6VgyXAf2xB+EHsjQIDAQAB';

if (perStore) {
  const locale = [APP_ORIGIN, API_URL].find((u) => !u.startsWith('https:') || /localhost|127\.0\.0\.1|\.test$/.test(u));
  if (locale) throw new Error(`Per lo store servono indirizzi https pubblici, trovato ${locale}`);
}

const dist = qui('./dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const define = {
  __APP_ORIGIN__: JSON.stringify(APP_ORIGIN),
  __API_URL__: JSON.stringify(API_URL),
  __LISTA_PROVA__: JSON.stringify(perStore ? [] : LISTA_PROVA),
};
const comune = { bundle: true, define, loader: { '.png': 'dataurl' as const }, target: 'chrome120', legalComments: 'none' as const };
await build({ ...comune, entryPoints: [qui('./src/sw/main.ts')], outfile: `${dist}/sw.js`, format: 'esm' });
await build({ ...comune, entryPoints: [qui('./src/content/index.ts')], outfile: `${dist}/content.js`, format: 'iife' });
await build({ ...comune, entryPoints: [qui('./src/popup/popup.ts')], outfile: `${dist}/popup.js`, format: 'iife' });
await cp(qui('./src/popup/popup.html'), `${dist}/popup.html`);
await cp(qui('./icone'), `${dist}/icone`, { recursive: true }).catch(() => {});

const app = new URL(APP_ORIGIN);
const icone = { 16: 'icone/16.png', 48: 'icone/48.png', 128: 'icone/128.png' };
const manifest = {
  icons: icone,
  manifest_version: 3,
  name: 'Security Board',
  version: '1.0.0',
  description: 'Impara la sicurezza mentre navighi: avvisi, missioni e punti. I tuoi indirizzi restano sul dispositivo.',
  ...(perStore ? {} : { key: CHIAVE_SVILUPPO }),
  permissions: ['storage', 'cookies', 'alarms', 'unlimitedStorage'],
  host_permissions: ['<all_urls>'],
  background: { service_worker: 'sw.js', type: 'module' },
  content_scripts: [{ matches: ['http://*/*', 'https://*/*'], js: ['content.js'], run_at: 'document_idle' }],
  action: { default_icon: icone, default_popup: 'popup.html', default_title: 'Security Board' },
  externally_connectable: { matches: [`${app.protocol}//${app.hostname}/*`] },
};
await writeFile(`${dist}/manifest.json`, JSON.stringify(manifest, null, 2));
console.log(`Estensione in ${dist} (app ${APP_ORIGIN}, API ${API_URL})`);
