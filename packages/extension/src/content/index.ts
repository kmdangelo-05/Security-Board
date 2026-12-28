import { avvia } from './main';

avvia(document, location, (m) => chrome.runtime.sendMessage(m).catch(() => null));
