// The wire protocol with the program that delivers messages (`machine` actors), all of it here. One JSON per line.
// In: {"v":1,"id","index","actor","command","stdin"?,"at","author","attempt","redelivery","catchup"}.
// Out: {"v":1,"claim":id} then {"v":1,"done":id,"result","reason"}.

export const PROTOCOL_VERSION = 1;

export type AnswerResult = 'applied' | 'refused' | 'failed' | 'unavailable';

export interface Delivery {
  id: string;
  command: string;
  stdin: string;
}

export type ParsedDelivery =
  | { ok: true; delivery: Delivery }
  /** `id` absent: the line cannot be answered. */
  | { ok: false; id?: string; reason: string };

/** Only the fields used here are checked: an operation carries its own ids and dates. */
export function parseDelivery(line: string): ParsedDelivery {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return { ok: false, reason: 'not JSON' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, reason: 'not an object' };
  }
  const { v, id, command, stdin = '' } = value as Record<string, unknown>;
  // Printable and short, so that it can be echoed back whatever else is wrong.
  if (typeof id !== 'string' || !/^[\x20-\x7e]{1,200}$/.test(id)) {
    return { ok: false, reason: 'no readable id' };
  }
  if (v !== PROTOCOL_VERSION) {
    return { ok: false, id, reason: 'unknown protocol version: update project on this machine (project cli update)' };
  }
  if (typeof command !== 'string' || typeof stdin !== 'string') {
    return { ok: false, id, reason: 'the fields "command" and "stdin" must be texts' };
  }
  return { ok: true, delivery: { id, command, stdin } };
}

export function claimLine(id: string): string {
  return `${JSON.stringify({ v: PROTOCOL_VERSION, claim: id })}\n`;
}

export function doneLine(id: string, result: AnswerResult, reason: string): string {
  return `${JSON.stringify({ v: PROTOCOL_VERSION, done: id, result, reason })}\n`;
}
