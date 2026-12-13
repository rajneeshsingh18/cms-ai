#!/usr/bin/env node
/**
 * First-load JavaScript report + budget gate.
 *
 * Computes, per App Router route, the gzipped size of every JS file the
 * browser must download before the page is interactive (framework runtime +
 * shared chunks + layout/page chunks), using the build manifests Next.js
 * writes. This is the number the "≤ 150 KB first-load JS" budget refers to.
 *
 * It deliberately does NOT count scripts injected at runtime by third parties
 * (e.g. Clerk's clerk-js from its CDN); Lighthouse's "JS KB" column covers those.
 *
 * Usage:
 *   node scripts/perf/bundle-report.mjs                       # report only
 *   node scripts/perf/bundle-report.mjs --budget 150 --routes "^/\(public\)"
 *   node scripts/perf/bundle-report.mjs --dist .next-bench --json out.json
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : process.argv[index + 1];
}

const dist = arg('dist', process.env.NEXT_DIST_DIR ?? '.next');
const budgetKB = arg('budget') ? Number(arg('budget')) : null;
const routeFilter = new RegExp(arg('routes', '.*'));
const jsonOut = arg('json');

const appManifestPath = join(dist, 'app-build-manifest.json');
if (!existsSync(appManifestPath)) {
  console.error(`No ${appManifestPath}; run "next build" first.`);
  process.exit(1);
}

const appManifest = JSON.parse(readFileSync(appManifestPath, 'utf8')).pages;
const buildManifest = JSON.parse(readFileSync(join(dist, 'build-manifest.json'), 'utf8'));
const rootMain = buildManifest.rootMainFiles ?? [];

const sizeCache = new Map();
function gzipKB(file) {
  if (!sizeCache.has(file)) {
    const path = join(dist, file);
    sizeCache.set(file, existsSync(path) ? gzipSync(readFileSync(path), { level: 9 }).length / 1024 : 0);
  }
  return sizeCache.get(file);
}

const rows = [];
for (const [route, files] of Object.entries(appManifest)) {
  // Only user-facing pages; skip route handlers, metadata routes and Next internals.
  if (!route.endsWith('/page') || route.startsWith('/_')) continue;
  if (!routeFilter.test(route)) continue;
  const js = [...new Set([...rootMain, ...files])].filter((file) => file.endsWith('.js'));
  const total = js.reduce((sum, file) => sum + gzipKB(file), 0);
  rows.push({ route, files: js.length, firstLoadKB: Number(total.toFixed(1)) });
}
rows.sort((a, b) => b.firstLoadKB - a.firstLoadKB);

console.log('| Route | JS files | First-load JS (gzip KB) |');
console.log('|---|---|---|');
for (const row of rows) console.log(`| ${row.route} | ${row.files} | ${row.firstLoadKB} |`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows, null, 2));

if (budgetKB !== null) {
  if (rows.length === 0) {
    console.error(`\nNo routes matched ${routeFilter}; refusing to pass an empty budget check.`);
    process.exit(1);
  }
  const over = rows.filter((row) => row.firstLoadKB > budgetKB);
  if (over.length > 0) {
    console.error(`\nBudget exceeded (${budgetKB} KB):`);
    for (const row of over) console.error(`  ${row.route}: ${row.firstLoadKB} KB`);
    process.exit(1);
  }
  console.log(`\nAll ${rows.length} matching routes are within the ${budgetKB} KB budget.`);
}
