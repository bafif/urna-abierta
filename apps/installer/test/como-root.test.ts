import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { asRoot } from '../src/ssh.ts';

const folders: string[] = [];
afterEach(() => folders.splice(0).forEach((each) => rmSync(each, { recursive: true, force: true })));

/** A machine with only these programs, each one with what it answers to anything. */
function machine(programs: Record<string, string>): string {
  const path = mkdtempSync(join(tmpdir(), 'urna-root-'));
  folders.push(path);
  symlinkSync('/bin/sh', join(path, 'sh'));
  for (const [name, body] of Object.entries(programs)) writeFileSync(join(path, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return path;
}

const LETS = (name: string) => `[ "$2" = true ] || echo "${name} $*"`;
const REFUSES = 'echo "sudo: a password is required" >&2; exit 1';
const run = (programs: Record<string, string>) => execFileSync('/bin/sh', ['-c', asRoot('id -u')], { env: { PATH: machine(programs) }, encoding: 'utf8' }).trim();

describe('acting as root over SSH', () => {
  it('uses sudo where it lets the user', () => {
    expect(run({ sudo: LETS('sudo') })).toBe('sudo -n id -u');
  });

  it('uses doas where there is no sudo', () => {
    expect(run({ doas: LETS('doas') })).toBe('doas -n id -u');
  });

  it('uses doas where the installation added a sudo that does not know the user', () => {
    expect(run({ sudo: REFUSES, doas: LETS('doas') })).toBe('doas -n id -u');
  });
});
