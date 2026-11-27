#!/usr/bin/env node
// Simplify the merged boundary GeoJSON into compact TopoJSON for the browser (topology-preserving).
import { mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import mapshaper from 'mapshaper';

const root = resolve(import.meta.dirname, '..');
const input = resolve(root, 'data/processed/geo/world.geojson');
const outDir = resolve(root, 'public/data/geo');
mkdirSync(outDir, { recursive: true });
const out = resolve(outDir, 'world.topo.json');
await mapshaper.runCommands(
  `-i "${input}" name=world -simplify 12% weighted keep-shapes -clean -o "${out}" format=topojson quantization=50000 precision=0.001`,
);
console.log(`world.topo.json: ${(statSync(out).size / 1024).toFixed(0)} KB`);
