import type { ApiCookie, Cookie } from '../src/sw/cookie';

export function memoria() {
  const mappa = new Map<string, unknown>();
  return {
    mappa,
    get: async (k: string) => structuredClone(mappa.get(k)),
    set: async (k: string, v: unknown) => void mappa.set(k, structuredClone(v)),
  };
}

export function chiaveProva(): () => Promise<CryptoKey> {
  const chiave = crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return () => chiave;
}

const nelDominio = (host: string, dominio: string) => {
  const d = dominio.replace(/^\./, '');
  return host === d || host.endsWith(`.${d}`);
};

export function cookieFinti(iniziali: Cookie[]): ApiCookie & { elenco: Cookie[] } {
  const api = {
    elenco: [...iniziali],
    async getAll({ url, domain }: { url?: string; domain?: string }) {
      return api.elenco.filter((c) =>
        url ? nelDominio(new URL(url).hostname, c.domain) : nelDominio(c.domain.replace(/^\./, ''), domain!),
      );
    },
    async remove({ url, name }: { url: string; name: string }) {
      api.elenco = api.elenco.filter((c) => !(c.name === name && nelDominio(new URL(url).hostname, c.domain)));
    },
  };
  return api;
}
