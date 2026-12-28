import { NOMI_TRACCIANTI, TRACCIANTI } from '../dati/traccianti';

export interface Cookie {
  name: string;
  domain: string;
  path: string;
  secure: boolean;
}

export interface ApiCookie {
  getAll(dettagli: { url?: string; domain?: string }): Promise<Cookie[]>;
  remove(dettagli: { url: string; name: string }): Promise<unknown>;
}

const nel = (host: string, dominio: string) => host === dominio || host.endsWith(`.${dominio}`);

const tracciante = (c: { domain: string; name?: string }) =>
  TRACCIANTI.some((d) => nel(c.domain.replace(/^\./, ''), d)) || NOMI_TRACCIANTI.test(c.name ?? '');

export function contaTraccianti(cookie: { domain: string; name?: string }[]): number {
  return cookie.filter(tracciante).length;
}

/**
 * Di prima parte solo i cookie dal nome noto (mai le sessioni del sito);
 * di terze parti quelli dei domini di solo tracciamento che la pagina ha contattato.
 */
export async function trovaTraccianti(api: ApiCookie, urlPagina: string, risorse: string[]): Promise<Cookie[]> {
  const pagina = new URL(urlPagina).hostname;
  const contattati = TRACCIANTI.filter((d) => !nel(pagina, d) && risorse.some((h) => nel(h, d)));
  const [proprie, ...terze] = await Promise.all([
    api.getAll({ url: urlPagina }),
    ...contattati.map((domain) => api.getAll({ domain })),
  ]);
  const candidati = [...proprie!.filter((c) => NOMI_TRACCIANTI.test(c.name)), ...terze.flat()];
  return [...new Map(candidati.map((c) => [`${c.domain}|${c.path}|${c.name}`, c])).values()];
}

export async function cancellaTraccianti(api: ApiCookie, urlPagina: string, risorse: string[]): Promise<number> {
  const trovati = await trovaTraccianti(api, urlPagina, risorse);
  await Promise.all(
    trovati.map((c) =>
      api.remove({ url: `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path}`, name: c.name }),
    ),
  );
  return trovati.length;
}
