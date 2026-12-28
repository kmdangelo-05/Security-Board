import { spawn } from 'node:child_process';
import nodemailer from 'nodemailer';

export interface Mailer {
  invia(a: string, oggetto: string, testo: string): Promise<void>;
}

/** Apre un indirizzo in Chrome. */
function apriInChrome(url: string): void {
  const [comando, argomenti] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', 'chrome', url]] : ['open', [url]];
  spawn(comando as string, argomenti as string[], { windowsHide: true, stdio: 'ignore' }).on('error', () => {});
}

/**
 * Senza SMTP_URL il messaggio, link compreso, compare nel terminale.
 * Con APRI_LINK (pacchetto per utenti, senza terminale) il link dell'app si apre da solo.
 */
export function creaMailer(env: NodeJS.ProcessEnv, apri = apriInChrome): Mailer {
  if (!env.SMTP_URL) {
    if (env.NODE_ENV === 'production') throw new Error('In produzione serve SMTP_URL');
    return {
      invia: async (a, oggetto, testo) => {
        console.log(`\n[email per ${a}] ${oggetto}\n${testo}\n`);
        const link = env.APRI_LINK === '1' && testo.split(/\s+/).find((p) => p.startsWith(`${env.APP_ORIGIN}/`));
        if (link) apri(link);
      },
    };
  }
  const trasporto = nodemailer.createTransport(env.SMTP_URL);
  const from = env.MAIL_FROM ?? 'Security Board <no-reply@localhost>';
  return { invia: async (to, subject, text) => void (await trasporto.sendMail({ from, to, subject, text })) };
}
