// Spegne il server avviato da avvia.mjs.
import { readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const file = join(process.env.LOCALAPPDATA ?? homedir(), 'SecurityBoard', 'server.pid');
// solo se il server risponde: un numero vecchio potrebbe ormai essere di un altro programma
if (await fetch('http://localhost:4747').then(() => true, () => false)) {
  try {
    process.kill(Number(readFileSync(file, 'utf8')));
    rmSync(file);
  } catch {
    // già chiuso
  }
}
