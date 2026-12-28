import { archivioPredefinito } from '../sw/archivio-locale';
import { riepiloga } from '../sw/bridge';

async function mostra() {
  const r = riepiloga(await archivioPredefinito().leggiStato());
  const scrivi = (id: string, testo: string) => (document.getElementById(id)!.textContent = testo);
  scrivi('punti', String(r.punti));
  scrivi('streak', String(r.streak));
  scrivi('postura', r.postura === null ? 'non ancora disponibile' : `${r.postura} / 100`);
}

(document.getElementById('app') as HTMLAnchorElement).href = __APP_ORIGIN__;
void mostra();
