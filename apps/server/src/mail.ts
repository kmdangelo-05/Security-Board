import nodemailer from 'nodemailer';

export interface Mailer {
  invia(a: string, oggetto: string, testo: string): Promise<void>;
}

/** Senza SMTP_URL (sviluppo) il messaggio, link compreso, compare nel terminale. */
export function creaMailer(env: NodeJS.ProcessEnv): Mailer {
  if (!env.SMTP_URL) {
    if (env.NODE_ENV === 'production') throw new Error('In produzione serve SMTP_URL');
    return { invia: async (a, oggetto, testo) => console.log(`\n[email per ${a}] ${oggetto}\n${testo}\n`) };
  }
  const trasporto = nodemailer.createTransport(env.SMTP_URL);
  const from = env.MAIL_FROM ?? 'Security Board <no-reply@localhost>';
  return { invia: async (to, subject, text) => void (await trasporto.sendMail({ from, to, subject, text })) };
}
