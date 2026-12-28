import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { hashPassword } from '../src/lib/password.js';

const root = new URL('../../', import.meta.url);

test('una avalancha de contraseñas se corta y después todo sigue funcionando', async () => {
  const all = await Promise.allSettled(Array.from({ length: 80 }, () => hashPassword('password-1')));
  const no = all.filter((x) => x.status === 'rejected');
  assert.ok(no.length >= 40, `rechazadas: ${no.length}`); assert.ok(no.every((x) => x.reason.status === 429));
  assert.ok(all.length - no.length >= 30, 'las que caben en la cola se atienden');
  assert.match(await hashPassword('password-1'), /^scrypt/);
});

test('el contenedor va sin privilegios, con límites y solo en IPv4', () => {
  const compose = fs.readFileSync(new URL('docker-compose.yml', root), 'utf8');
  for (const s of ['read_only: true', 'cap_drop: [ALL]', 'no-new-privileges:true', 'mem_limit:', 'pids_limit:']) assert.ok(compose.includes(s), s);
  for (const p of /ports: \[(.*?)\]/.exec(compose)[1].split(', ')) assert.match(p, /^"0\.0\.0\.0:/);
});

test('las acciones de terceros van fijadas a su commit', () => {
  const dir = new URL('.github/workflows/', root);
  for (const f of fs.readdirSync(dir)) for (const [, name, ref] of fs.readFileSync(new URL(f, dir), 'utf8').matchAll(/uses:\s*([\w./-]+)@(\S+)/g))
    if (!name.startsWith('DavidVerduin/')) assert.match(ref, /^[0-9a-f]{40}$/, `${f}: ${name}@${ref}`);
});
