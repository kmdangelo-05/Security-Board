// Prepara quello che va caricato su Altervista e l'estensione che gli parla.
// Uso: npm run pacchetto:altervista -- https://nomeutente.altervista.org
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const radice = join(import.meta.dirname, '..');
const indirizzo = URL.parse(process.argv[2] ?? '');
const nome = indirizzo?.hostname.match(/^([a-z0-9-]+)\.altervista\.org$/)?.[1];
if (!nome || indirizzo.protocol !== 'https:') {
  console.error('Uso: npm run pacchetto:altervista -- https://nomeutente.altervista.org');
  process.exit(1);
}
const origine = indirizzo.origin;

const fuori = join(radice, 'dist', 'altervista');
const sito = join(fuori, 'sito');
const npm = (env) => execFileSync('npm', ['run', 'build'], { cwd: radice, env: { ...process.env, ...env }, stdio: 'inherit' });

rmSync(fuori, { recursive: true, force: true });
mkdirSync(fuori, { recursive: true });
try {
  npm({ APP_ORIGIN: origine, API_URL: origine, LISTA_PROVA: ',' });
  cpSync(join(radice, 'apps/web/dist'), sito, { recursive: true });
  cpSync(join(radice, 'apps/server-php/public'), sito, { recursive: true });
  cpSync(join(radice, 'packages/extension/dist'), join(fuori, 'estensione'), { recursive: true });
} finally {
  npm({}); // le cartelle dist tornano quelle di sviluppo
}

// su Altervista il database si chiama my_<nome> e si raggiunge da localhost con il nome dell'account
writeFileSync(
  join(sito, 'app', 'config.php'),
  `<?php
return [
    'app_origin' => '${origine}',
    'db_dsn' => 'mysql:host=localhost;dbname=my_${nome};charset=utf8mb4',
    'db_utente' => '${nome}',
    'db_password' => '',
    'mittente' => 'Security Board <no-reply@${indirizzo.hostname}>',
    'posta_file' => null,
];
`,
);

execFileSync('zip', ['-qr', '../sito.zip', '.'], { cwd: sito });
execFileSync('zip', ['-qr', '../estensione.zip', '.'], { cwd: join(fuori, 'estensione') });
console.log(`
Pronto in ${fuori}
  sito/            da caricare nella cartella principale con il File Manager (anche i file .htaccess)
  sito.zip         la stessa cosa in un solo file
  estensione/      da caricare in chrome://extensions («Carica estensione non pacchettizzata»)
  estensione.zip   la stessa cosa da consegnare agli utenti
Istruzioni: docs/altervista.md`);
