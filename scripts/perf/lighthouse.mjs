#!/usr/bin/env node
/**
 * Reproducible Lighthouse runner.
 *
 * Runs Lighthouse (mobile preset, simulated 4G + 4x CPU slowdown — the same
 * conditions PageSpeed Insights uses) N times per URL and reports the MEDIAN
 * of each metric. Medians matter: single Lighthouse runs vary by ±5 points.
 *
 * Usage:
 *   node scripts/perf/lighthouse.mjs --base http://localhost:3000 \
 *     --paths /,/blog/some-slug,/tags/react --runs 3 --out perf-results/after
 *   Add --desktop for the desktop preset.
 *
 * Requires Chrome. Set CHROME_PATH to use a specific binary.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : process.argv[index + 1];
}

const base = arg('base', 'http://localhost:3000');
const paths = arg('paths', '/').split(',');
const runs = Number(arg('runs', '3'));
const outDir = arg('out', 'perf-results/latest');
const desktop = process.argv.includes('--desktop');
mkdirSync(outDir, { recursive: true });

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

/** Extracts the numbers we report from one Lighthouse JSON result. */
function extract(lhr) {
  const audit = (id) => lhr.audits[id]?.numericValue ?? NaN;
  const summary = lhr.audits['resource-summary']?.details?.items ?? [];
  const bytes = (type) => summary.find((item) => item.resourceType === type)?.transferSize ?? 0;
  const requests = summary.find((item) => item.resourceType === 'total')?.requestCount ?? 0;
  return {
    score: Math.round((lhr.categories.performance?.score ?? 0) * 100),
    a11y: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
    seo: Math.round((lhr.categories.seo?.score ?? 0) * 100),
    bestPractices: Math.round((lhr.categories['best-practices']?.score ?? 0) * 100),
    fcp: audit('first-contentful-paint'),
    lcp: audit('largest-contentful-paint'),
    tbt: audit('total-blocking-time'),
    cls: audit('cumulative-layout-shift'),
    si: audit('speed-index'),
    ttfb: audit('server-response-time'),
    totalKB: bytes('total') / 1024,
    scriptKB: bytes('script') / 1024,
    imageKB: bytes('image') / 1024,
    fontKB: bytes('font') / 1024,
    requests,
  };
}

const results = {};
for (const path of paths) {
  const url = new URL(path, base).toString();
  const samples = [];
  for (let run = 1; run <= runs; run += 1) {
    const file = join(outDir, `${path.replace(/[^a-z0-9]+/gi, '_') || 'root'}-${run}.json`);
    const flags = [
      '--yes',
      'lighthouse@13',
      url,
      '--quiet',
      '--output=json',
      `--output-path=${file}`,
      '--only-categories=performance,accessibility,seo,best-practices',
      '--chrome-flags=--headless=new --no-first-run',
    ];
    if (desktop) flags.push('--preset=desktop');
    execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', flags, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    samples.push(extract(JSON.parse(readFileSync(file, 'utf8'))));
  }
  const keys = Object.keys(samples[0]);
  results[path] = Object.fromEntries(keys.map((key) => [key, median(samples.map((s) => s[key]))]));
}

writeFileSync(join(outDir, 'summary.json'), JSON.stringify(results, null, 2));
const fmt = (n, digits = 0) => (Number.isFinite(n) ? n.toFixed(digits) : 'n/a');
console.log(`\nMedian of ${runs} run(s), ${desktop ? 'desktop' : 'mobile'} preset\n`);
console.log(
  '| Path | Perf | A11y | SEO | BP | FCP ms | LCP ms | TBT ms | CLS | TTFB ms | JS KB | Img KB | Font KB | Total KB | Req |',
);
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [path, r] of Object.entries(results)) {
  console.log(
    `| ${path} | ${r.score} | ${r.a11y} | ${r.seo} | ${r.bestPractices} | ${fmt(r.fcp)} | ${fmt(r.lcp)} | ${fmt(r.tbt)} | ${fmt(r.cls, 3)} | ${fmt(r.ttfb)} | ${fmt(r.scriptKB, 1)} | ${fmt(r.imageKB, 1)} | ${fmt(r.fontKB, 1)} | ${fmt(r.totalKB, 1)} | ${r.requests} |`,
  );
}
