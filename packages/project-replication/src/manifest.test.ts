import { WIRE_FIELDS } from '@wadeck-app/project-sdk';
import { describe, expect, it } from 'vitest';
import { allowManifest } from './manifest.js';

describe('allowManifest', () => {
  const manifest = allowManifest('1.0.0');

  it('has one actor entry per operation, within the limits of a manifest', () => {
    expect(manifest.entries.map((entry) => entry.stdin.fields.map((field) => field.key))).toEqual(Object.values(WIRE_FIELDS).map((fields) => Object.keys(fields)));
    expect(manifest.entries.length).toBeLessThanOrEqual(50);
    for (const entry of manifest.entries) {
      expect(entry).toMatchObject({ actor: 'project', for: 'permanent' });
      expect(entry.id).toMatch(/^[a-z][a-z-]*$/);
      expect(entry.text).toMatch(/^project [A-Za-z]+ -v <schema:int\(1,999\)>$/);
    }
    expect(Buffer.byteLength(JSON.stringify(manifest))).toBeLessThan(64 * 1024);
  });
});
