#!/usr/bin/env node
// Download and verify a validated data release (see ADR-012): node scripts/fetch-data-release.mjs [tag]
// Reads data/release.json ({ tag, url, sha256 }) when no tag is given.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const cfgPath = resolve(root, 'data/release.json');
if (!existsSync(cfgPath)) { console.error('data/release.json not found: run `npm run data:all` to build data from FAOSTAT.'); process.exit(2); }
const { url, sha256 } = JSON.parse(readFileSync(cfgPath, 'utf8'));
const res = await fetch(url);
if (!res.ok) { console.error(`Download failed: HTTP ${res.status}`); process.exit(1); }
const buf = Buffer.from(await res.arrayBuffer());
const digest = createHash('sha256').update(buf).digest('hex');
if (digest !== sha256) { console.error(`Checksum mismatch: expected ${sha256}, got ${digest}`); process.exit(1); }
mkdirSync(resolve(root, 'public'), { recursive: true });
const tmp = resolve(root, 'data/release.tar.gz');
writeFileSync(tmp, buf);
execFileSync('tar', ['-xzf', tmp, '-C', resolve(root, 'public')], { stdio: 'inherit' });
console.log(`Installed data release (${(buf.length / 1e6).toFixed(1)} MB, sha256 ${digest.slice(0, 12)}…)`);
