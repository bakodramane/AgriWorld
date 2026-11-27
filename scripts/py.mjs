#!/usr/bin/env node
// Cross-platform runner for the Python pipeline: uses .venv when present (Windows, macOS, Linux).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const candidates = process.platform === 'win32'
  ? [join(root, '.venv', 'Scripts', 'python.exe'), 'py', 'python']
  : [join(root, '.venv', 'bin', 'python'), 'python3', 'python'];
const python = candidates.find((c) => !c.includes('.venv') || existsSync(c));
const env = { ...process.env, PYTHONPATH: [join(root, 'pipelines'), process.env.PYTHONPATH].filter(Boolean).join(process.platform === 'win32' ? ';' : ':') };
const result = spawnSync(python, process.argv.slice(2), { stdio: 'inherit', cwd: root, env });
process.exit(result.status ?? 1);
