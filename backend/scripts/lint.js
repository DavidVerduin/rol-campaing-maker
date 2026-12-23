// Lint sin dependencias: sintaxis correcta y sin secretos evidentes.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const bad = [/AKIA[0-9A-Z]{16}/, /sk-ant-[A-Za-z0-9_-]{20,}/, /gh[pousr]_[A-Za-z0-9]{30,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
let fail = 0;
for (const d of ['src', 'test', 'scripts']) {
  for (const f of fs.readdirSync(d, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const p = `${d}/${f}`;
    try { execFileSync(process.execPath, ['--check', p], { stdio: 'pipe' }); } catch (e) { console.error(String(e.stderr)); fail = 1; }
    const t = fs.readFileSync(p, 'utf8');
    for (const r of bad) if (r.test(t)) { console.error(`posible secreto en ${p}`); fail = 1; }
  }
}
process.exit(fail);
