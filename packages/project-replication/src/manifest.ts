// The allow manifest (`machine batch-allow`, format v1): one permanent entry per operation, for the actor only, derived from the wire format.
import { ACTOR_NAME, WIRE_FIELDS, type WireFieldKind } from '@wadeck-app/project-sdk';

/** Longest text of one field, and the payload bound. */
const TEXT_MAX = 4096;
const LIST_MAX = 100;

type AllowType =
  | { kind: 'text'; max: number }
  | { kind: 'enum'; values: string[] }
  | { kind: 'list'; max: number; fields: AllowField[] };

interface AllowField {
  key: string;
  type: AllowType;
  optional?: true;
}

export interface AllowManifest {
  v: 1;
  name: string;
  tool: string;
  entries: {
    id: string;
    text: string;
    why: string;
    actor: string;
    for: 'permanent';
    stdin: { format: 'json'; chars: string[]; max: string; fields: AllowField[] };
  }[];
}

function allowType(kind: WireFieldKind): AllowType {
  switch (kind) {
    case 'flag':
      return { kind: 'enum', values: ['true', 'false'] };
    case 'priority':
      return { kind: 'enum', values: ['high', 'normal', 'low'] };
    case 'list':
      return { kind: 'list', max: LIST_MAX, fields: [{ key: 'value', type: { kind: 'text', max: TEXT_MAX } }] };
    default:
      return { kind: 'text', max: TEXT_MAX };
  }
}

const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function allowManifest(version: string): AllowManifest {
  return {
    v: 1,
    name: 'project actor',
    tool: `project ${version}`,
    entries: Object.entries(WIRE_FIELDS).map(([operation, fields]) => ({
      id: kebab(operation),
      text: `${ACTOR_NAME} ${operation} -v <schema:int(1,999)>`,
      why: `project: apply "${operation}" to the registry of this machine`,
      actor: ACTOR_NAME,
      for: 'permanent',
      stdin: {
        format: 'json',
        chars: ['utf8-text', 'json'],
        max: '64k',
        fields: Object.entries(fields).map(([key, kind]) => ({ key, type: allowType(kind), ...(kind === 'optional' ? { optional: true as const } : {}) })),
      },
    })),
  };
}
