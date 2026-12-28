import { archivioPredefinito, areaChrome, depositoIdb } from './archivio-locale';
import { gestisciMessaggioPagina, type Dipendenze, type MsgPagina } from './avvisi';
import { gestisciBridge } from './bridge';
import { ListaMinacce } from './lista-minacce';
import { inviaMetriche } from './sync';

const archivio = archivioPredefinito();
const lista = new ListaMinacce(depositoIdb(), (...a) => fetch(...a));

const dip: Dipendenze = {
  archivio,
  sessione: areaChrome(chrome.storage.session),
  lista: { contiene: async (h) => __LISTA_PROVA__.includes(h) || lista.contiene(h) },
  chiudiScheda: (id) => chrome.tabs.remove(id),
  puntiCambiati: () => sincronizza(),
  cookie: {
    getAll: (d) => chrome.cookies.getAll(d),
    remove: (d) => chrome.cookies.remove(d),
  },
  rispondeHttps: (url) =>
    fetch(url, { method: 'HEAD', credentials: 'omit', signal: AbortSignal.timeout(8000) }).then(
      () => true,
      () => false,
    ),
};

chrome.runtime.onMessage.addListener((msg: MsgPagina, mittente, rispondi) => {
  if (mittente.id !== chrome.runtime.id || mittente.frameId !== 0 || !mittente.url) return;
  gestisciMessaggioPagina(msg, { url: mittente.url, scheda: mittente.tab?.id }, dip).then(rispondi, () => rispondi(null));
  return true;
});

chrome.runtime.onMessageExternal.addListener((richiesta, mittente, rispondi) => {
  gestisciBridge(richiesta, mittente.origin ?? '', { archivio, appOrigin: __APP_ORIGIN__, sincronizza }).then(rispondi);
  return true;
});

const sincronizza = () => void inviaMetriche(archivio, (...a) => fetch(...a), __API_URL__);

const OGNI_12_ORE = 12 * 60;
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'lista') void lista.aggiorna();
  if (a.name === 'sync') sincronizza();
});
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create('lista', { periodInMinutes: OGNI_12_ORE });
  chrome.alarms.create('sync', { periodInMinutes: 2 * OGNI_12_ORE });
  void lista.aggiorna();
});
