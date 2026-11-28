#!/usr/bin/env node
// Secret scanner for tracked files and build output. Exits 1 on any finding.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const patterns = [
  [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, 'private key'],
  [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, 'JWT'],
  [/Bearer\s+[A-Za-z0-9\-_.]{24,}/, 'bearer token'],
  [/FAOSTAT_(API_)?(PASSWORD|TOKEN|KEY)\s*=\s*[^\s#]{4,}/, 'FAOSTAT credential assignment'],
];
const allow = [/^tests\/python\//, /^scripts\/scan-secrets\.mjs$/, /^pipelines\/agriworld_pipeline\/validation\/checks\.py$/];
const tracked = execSync('git ls-files', { cwd: root }).toString().split('\n').filter(Boolean);
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const extra = ['dist', 'public/data'].filter((d) => existsSync(join(root, d))).flatMap((d) => walk(join(root, d)).map((p) => p.slice(root.length + 1)));
const findings = [];
for (const file of [...tracked, ...extra]) {
  if (allow.some((a) => a.test(file)) || /\.(png|jpg|ico|woff2?|zip|parquet)$/.test(file)) continue;
  const full = join(root, file);
  if (!existsSync(full) || statSync(full).size > 25_000_000) continue;
  const text = readFileSync(full, 'utf8');
  for (const [re, label] of patterns) if (re.test(text)) findings.push(`${file}: ${label}`);
}
if (existsSync(join(root, '.env')) && tracked.includes('.env')) findings.push('.env is tracked by Git');
if (findings.length) { console.error('Potential secrets found:\n' + findings.join('\n')); process.exit(1); }
console.log(`Secret scan passed (${tracked.length + extra.length} files).`);
