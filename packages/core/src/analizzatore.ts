import { MinacciaRilevata, TipoMinaccia } from './tipi';

export interface CaratteristichePagina {
  hostname: string;
  haCampoPassword: boolean;
  hostAzioniPassword: string[];
  testoVisibile: string;
  link: { testo: string; host: string }[];
}

const SOGLIA_PHISHING = 0.5;

const MARCHI: Record<string, string[]> = {
  paypal: ['paypal.com', 'paypal.it', 'paypalobjects.com'],
  poste: ['poste.it'],
  postepay: ['poste.it', 'postepay.it'],
  intesasanpaolo: ['intesasanpaolo.com'],
  unicredit: ['unicredit.it', 'unicredit.eu'],
  amazon: ['amazon.it', 'amazon.com', 'amazon.de', 'amazon.fr', 'amazon.es', 'amazon.nl', 'amazon.co.uk', 'amazon.ca', 'amazon.co.jp'],
  apple: ['apple.com'],
  icloud: ['icloud.com', 'apple.com'],
  microsoft: ['microsoft.com', 'microsoftonline.com', 'live.com'],
  google: ['google.com', 'google.it', 'google.de', 'google.fr', 'google.es', 'google.co.uk', 'google.ch', 'google.at', 'google.nl'],
  netflix: ['netflix.com'],
  facebook: ['facebook.com'],
  instagram: ['instagram.com'],
  inps: ['inps.it'],
  agenziaentrate: ['agenziaentrate.gov.it'],
};

const URGENZA =
  /(sarà (sospeso|bloccato|chiuso)|entro 24 ore|verifica (subito|immediatamente)|account (sospeso|bloccato|limitato)|azione richiesta|account (has been|will be) (suspended|locked|closed)|within 24 hours|verify (your account )?(now|immediately)|urgent action)/i;
const FALSO_VIRUS =
  /(il tuo (computer|pc|dispositivo|telefono) (è|e') (stato )?infett|il tuo (computer|pc|dispositivo|telefono) è stato infettato|sono stati rilevati virus sul tuo|your (computer|pc|device) (is|has been) infected|viruses? (was |were )?detected on your)/i;
// la finestra Esegui di Windows non compare quasi mai in pagine legittime; il terminale sì (documentazione)
const ESEGUI = 'win(dows)?\\s*\\+\\s*[rx]';
const TERMINALE = 'terminale?|powershell|prompt dei comandi|command prompt';
const INCOLLA = '(incolla|paste|ctrl\\s*\\+\\s*v)';
const daIncollare = (strumento: string) =>
  new RegExp(`(${strumento})[\\s\\S]{0,100}${INCOLLA}|${INCOLLA}[\\s\\S]{0,100}(${strumento})`, 'i');
const COMANDI_ESEGUI = daIncollare(ESEGUI);
const COMANDI_TERMINALE = daIncollare(TERMINALE);
// esca tipica che accompagna la richiesta di incollare un comando nel terminale
const VERIFICA_UMANA = /(verifica(re)? (di essere|che sei) (un )?(essere )?umano|verify (that )?you('re| are) (a )?human|non sono un robot|i'?m not a robot)/i;
// "se il tuo computer è stato infettato" può essere un articolo: la stessa frase senza condizionale davanti
// è un allarme diretto. La condizionale vale solo per la frase a cui è attaccata, non per il resto della pagina.
const FALSO_VIRUS_DIRETTO = new RegExp(`(?<!\\b(se|if|whether) )${FALSO_VIRUS.source}`, 'i');
// un numero da chiamare o l'invito a non chiudere la pagina
const FINTO_SUPPORTO =
  /((chiama(re|te)?|contatta(re|te)?|telefona(re|te)?|call|phone|ring)\b[^.!?]{0,40}\+?\d[\d ().-]{6,}\d|(chiama(re|te)?|telefona(re|te)?) (subito |immediatamente )?(l['’]assistenza|il supporto|il numero|microsoft)|non chiudere (questa )?(pagina|finestra)|call (microsoft |apple )?(support|now)|do not close this (page|window))/i;
// solo estensioni di dominio comuni: "Node.js", "README.md" o "Informativa.pdf" non sono indirizzi
const DOMINIO_NEL_TESTO =
  /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|net|org|it|eu|info|biz|gov|edu|co|uk|de|fr|es|ch|at|io|app|dev|online|site|shop|xyz|me|us|ru|cn))(?:[/?#]\S*)?$/i;
const IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;

export function isHostLocale(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h === '::1' || h === '[::1]') return true;
  if (!IPV4.test(h)) return false;
  const [a, b] = h.split('.').map(Number) as [number, number];
  return a === 127 || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

const appartiene = (host: string, dominio: string) => host === dominio || host.endsWith(`.${dominio}`);
// Approssimazione del dominio registrabile: ultime due etichette (non gestisce i suffissi tipo co.uk).
const dominioBase = (host: string) => host.split('.').slice(-2).join('.');

export class AnalizzatoreEuristico {
  readonly sogliaLatenzaMs = 50;

  analizzaPagina(
    c: CaratteristichePagina,
    sslValido: boolean,
    cookieTraccianti: number,
    inListaNera = false,
  ): MinacciaRilevata | null {
    if (inListaNera) return new MinacciaRilevata(TipoMinaccia.MINACCIA_DINAMICA, 3);
    if (this.rilevaPhishing(c) >= SOGLIA_PHISHING) return new MinacciaRilevata(TipoMinaccia.PHISHING_DOM, 3);
    if (!this.verificaSSL(sslValido) && !isHostLocale(c.hostname))
      return new MinacciaRilevata(TipoMinaccia.ASSENZA_HTTPS, c.haCampoPassword ? 2 : 1);
    if (cookieTraccianti > 0) return new MinacciaRilevata(TipoMinaccia.COOKIE_TRACCIAMENTO, 1);
    return null;
  }

  verificaSSL(sslValido: boolean): boolean {
    return sslValido;
  }

  /** Punteggio 0..1 */
  rilevaPhishing(c: CaratteristichePagina): number {
    const host = c.hostname.toLowerCase();
    if (isHostLocale(host)) return 0;
    const etichette = host.split(/[.-]/);
    const marchioEstraneo = Object.entries(MARCHI).some(
      ([marchio, ufficiali]) =>
        etichette.includes(marchio) &&
        !ufficiali.some((d) => appartiene(host, d)),
    );
    const linkIngannevole = c.link.some((l) => {
      const mostrato = DOMINIO_NEL_TESTO.exec(l.testo.trim())?.[1]?.toLowerCase();
      return !!mostrato && !!l.host && dominioBase(mostrato) !== dominioBase(l.host.toLowerCase());
    });
    const esca = FINTO_SUPPORTO.test(c.testoVisibile);
    const falsoVirus = FALSO_VIRUS_DIRETTO.test(c.testoVisibile) || (esca && FALSO_VIRUS.test(c.testoVisibile));
    const indizi: [boolean, number][] = [
      [IPV4.test(host), 0.3],
      [host.split('.').some((e) => e.startsWith('xn--')), 0.3],
      [marchioEstraneo, 0.35],
      [c.hostAzioniPassword.some((h) => dominioBase(h) !== dominioBase(host)), 0.3],
      [URGENZA.test(c.testoVisibile), 0.2],
      [linkIngannevole, 0.2],
      [falsoVirus, 0.5],
      [esca, 0.2],
      [COMANDI_ESEGUI.test(c.testoVisibile), 0.6],
      [COMANDI_TERMINALE.test(c.testoVisibile), 0.45],
      [VERIFICA_UMANA.test(c.testoVisibile), 0.2],
    ];
    const totale = indizi.reduce((s, [presente, peso]) => s + (presente ? peso : 0), 0);
    return Math.min(1, Math.round(totale * 100) / 100);
  }
}
