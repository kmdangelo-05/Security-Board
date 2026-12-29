import { z } from 'zod';
import type { Riepilogo } from './telemetria';
import { ModalitaEsperienza } from './tipi';

const msg = <T extends string, S extends z.ZodRawShape>(tipo: T, campi: S) => z.strictObject({ tipo: z.literal(tipo), ...campi });

/** Messaggi dalla web app all'estensione. */
export const RichiestaBridge = z.discriminatedUnion('tipo', [
  msg('PING', {}),
  msg('GET_RIEPILOGO', {}),
  msg('GET_MISSIONI', {}),
  msg('COMPLETA_MISSIONE', { idModulo: z.string().max(40), risposte: z.array(z.number().int().min(0).max(9)).max(5) }),
  msg('IMPOSTA_MODALITA', { modalita: z.enum(ModalitaEsperienza), penalitaAttive: z.boolean() }),
  msg('COLLEGA_ACCOUNT', { idUtente: z.string().min(1).max(64), azzera: z.boolean() }),
  msg('ATTIVA_SYNC', { token: z.string().min(16).max(200) }),
  msg('DISATTIVA_SYNC', {}),
  msg('ESPORTA', {}),
]);
export type RichiestaBridge = z.infer<typeof RichiestaBridge>;

export type ErroreBridge = 'SCHEMA' | 'ORIGINE' | 'ACCOUNT_DIVERSO' | 'MISSIONE_BLOCCATA' | 'QUIZ_ERRATO';
export type Risposta<T = unknown> = { ok: true; dati: T } | { ok: false; errore: ErroreBridge };

export interface DatiRiepilogo {
  punti: number;
  streak: number;
  badge: string[];
  modalita: ModalitaEsperienza;
  penalitaAttive: boolean;
  postura: number | null;
  kpi: Riepilogo;
  settimane: (Riepilogo & { settimana: string })[];
  missioniCompletate: string[];
  syncAttiva: boolean;
}

const secondi = z.number().min(0).nullable();

/** Unico contenuto inviato al server dall'estensione. Schema stretto: nessun campo in più. */
export const SyncPayload = z.strictObject({
  punti: z.number().int().min(0),
  streak: z.number().int().min(0),
  competitiva: z.boolean(),
  settimane: z
    .array(
      z.strictObject({
        settimana: z.string().regex(/^\d{4}-W\d{2}$/),
        mtvdMedioSec: secondi,
        mdaMedioSec: secondi,
        tassoRecidiva: z.number().min(0).max(1).nullable(),
        n: z.number().int().min(0),
      }),
    )
    .max(12),
  // quanto serve a ripristinare i progressi dopo una reinstallazione: nessun indirizzo
  profilo: z
    .strictObject({
      missioni: z.array(z.string().max(40)).max(40),
      badge: z.array(z.string().max(40)).max(40),
      ultimoGiorno: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      penalita: z.boolean(),
    })
    .optional(),
});
export type SyncPayload = z.infer<typeof SyncPayload>;
