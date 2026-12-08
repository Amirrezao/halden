/**
 * Lab audit of the built site: Web Vitals (median of several runs on a throttled mid-range phone),
 * page weight, unused code, console errors, basic accessibility checks and device screenshots.
 *
 * usage: node scripts/audit.ts [--runs 3] [--no-screens] [--low-end] [--pages index.html,shop/index.html] [--url http://127.0.0.1:8080/halden/]
 * Without --url it serves dist/ itself. Results go to audit-output/.
 */
import { chromium, devices, type Browser, type BrowserContextOptions } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { PAGES } from './pages.ts';
import { serve } from './serve.ts';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const RUNS = Number(arg('runs', '3'));
const OUT = path.resolve(arg('out', 'audit-output'));
const BLOCK_EXTERNAL = /fonts\.(googleapis|gstatic)\.com/;

/** Lighthouse-style mobile profile: mid-range phone, 4x slower CPU, slow 4G. */
const MOBILE: BrowserContextOptions = {
  viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true, userAgent: devices['Pixel 7'].userAgent,
};
/**
 * --low-end swaps in DevTools' "low-end mobile" profile: 6x slower CPU and a 3G-class link
 * (400 ms round trips, 400 kbps down), for the cheap Android phones a lot of visitors use.
 */
const LOW_END = process.argv.includes('--low-end');
const CPU_RATE = LOW_END ? 6 : 4;
const NETWORK = LOW_END
  ? { offline: false, latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 }
  : { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 };
const ONLY = arg('pages', '').split(',').filter(Boolean);

interface Vitals { fcp: number; lcp: number; cls: number; longTasks: [number, number][]; events: [string, number][] }
interface RunResult {
  fcp: number; lcp: number; cls: number; tbt: number; maxEventMs: number; loadMs: number; requests: number;
  bytesByType: Record<string, number>; errors: string[]; unusedJsPercent: number; unusedCssPercent: number;
}

/** Runs in the page before any script: collects paint, layout-shift, long-task and event timings. */
function collectVitals(): void {
  const v: Vitals = { fcp: 0, lcp: 0, cls: 0, longTasks: [], events: [] };
  (window as unknown as { __vitals: Vitals }).__vitals = v;
  const observe = (type: string, fn: (entry: PerformanceEntry) => void, extra: object = {}) =>
    new PerformanceObserver(list => list.getEntries().forEach(fn)).observe({ type, buffered: true, ...extra });
  observe('largest-contentful-paint', e => { v.lcp = e.startTime; });
  observe('paint', e => { if (e.name === 'first-contentful-paint') v.fcp = e.startTime; });
  observe('longtask', e => { v.longTasks.push([e.startTime, e.duration]); });
  observe('event', e => { if ((e as PerformanceEventTiming).interactionId) v.events.push([e.name, e.duration]); }, { durationThreshold: 16 });
  let session = 0, sessionStart = 0, last = 0;
  observe('layout-shift', e => {
    const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
    if (shift.hadRecentInput) return;
    if (e.startTime - last > 1000 || e.startTime - sessionStart > 5000) { session = 0; sessionStart = e.startTime; }
    session += shift.value; last = e.startTime; v.cls = Math.max(v.cls, session);
  });
}

async function measure(browser: Browser, url: string, mobile: boolean): Promise<RunResult> {
  const context = await browser.newContext(mobile ? MOBILE : { viewport: { width: 1440, height: 900 } });
  await context.route(BLOCK_EXTERNAL, route => route.abort());
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (mobile) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE });
    await cdp.send('Network.emulateNetworkConditions', NETWORK);
  }
  const responses = new Map<string, { type: string; size: number }>();
  cdp.on('Network.responseReceived', e => { responses.set(e.requestId, { type: e.type, size: 0 }); });
  cdp.on('Network.loadingFinished', e => { const r = responses.get(e.requestId); if (r) r.size = e.encodedDataLength; });
  const errors: string[] = [];
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(collectVitals);
  await page.coverage.startJSCoverage();
  await page.coverage.startCSSCoverage();
  const started = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 90_000 });
  await page.waitForTimeout(2500);
  const loadMs = Date.now() - started;
  await page.mouse.click(5, 300).catch(() => {});
  await page.keyboard.press('Tab').catch(() => {});
  await page.waitForTimeout(400);
  const v = await page.evaluate(() => (window as unknown as { __vitals: Vitals }).__vitals);
  const js = await page.coverage.stopJSCoverage();
  const css = await page.coverage.stopCSSCoverage();
  await context.close();

  let jsTotal = 0, jsUnused = 0;
  for (const entry of js) {
    if (!entry.url.includes('/assets/')) continue;
    jsTotal += entry.source?.length ?? 0;
    for (const fn of entry.functions) for (const range of fn.ranges) if (range.count === 0) jsUnused += range.endOffset - range.startOffset;
  }
  let cssTotal = 0, cssUsed = 0;
  for (const entry of css) { cssTotal += entry.text?.length ?? 0; cssUsed += entry.ranges.reduce((sum, r) => sum + r.end - r.start, 0); }
  const bytesByType: Record<string, number> = {};
  for (const r of responses.values()) if (r.size) bytesByType[r.type] = (bytesByType[r.type] ?? 0) + r.size;
  return {
    fcp: v.fcp, lcp: v.lcp, cls: v.cls,
    tbt: v.longTasks.filter(([start]) => start >= v.fcp).reduce((sum, [, d]) => sum + Math.max(0, d - 50), 0),
    maxEventMs: Math.max(0, ...v.events.map(e => e[1])), loadMs, requests: responses.size, bytesByType, errors,
    unusedJsPercent: jsTotal ? Math.min(100, (100 * jsUnused) / jsTotal) : 0,
    unusedCssPercent: cssTotal ? 100 * (1 - cssUsed / cssTotal) : 0,
  };
}

/** Quick structural accessibility checks (not a replacement for a full axe audit). */
async function accessibility(browser: Browser, url: string): Promise<string[]> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.route(BLOCK_EXTERNAL, route => route.abort());
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const issues = await page.evaluate(() => {
    const visible = (el: Element) => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getClientRects().length > 0; };
    const accessibleName = (el: Element) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || el.querySelector('img[alt]')?.getAttribute('alt') || '').trim();
    const found: string[] = [];
    if (!document.documentElement.lang) found.push('html lang missing');
    document.querySelectorAll('img').forEach(img => { if (!img.hasAttribute('alt')) found.push('img without alt: ' + img.src.split('/').pop()); });
    document.querySelectorAll('button, a[href], [role=button]').forEach(el => { if (visible(el) && !accessibleName(el)) found.push('control without a name: ' + el.outerHTML.slice(0, 80)); });
    document.querySelectorAll<HTMLInputElement>('input, select, textarea').forEach(field => {
      if (field.type === 'hidden' || !visible(field)) return;
      const labelled = (field.id && document.querySelector(`label[for="${field.id}"]`)) || field.closest('label') || field.getAttribute('aria-label') || field.getAttribute('aria-labelledby');
      if (!labelled) found.push('field without a label: ' + field.outerHTML.slice(0, 80));
    });
    const ids = new Map<string, number>();
    document.querySelectorAll('[id]').forEach(el => ids.set(el.id, (ids.get(el.id) ?? 0) + 1));
    ids.forEach((n, id) => { if (n > 1) found.push('duplicate id: ' + id); });
    const h1 = [...document.querySelectorAll('h1')].filter(visible).length;
    if (h1 !== 1) found.push('visible h1 count = ' + h1);
    if (!document.querySelector('main')) found.push('no <main> landmark');
    return found;
  });
  await context.close();
  return issues;
}

async function screenshots(browser: Browser, base: string): Promise<void> {
  const list: Record<string, BrowserContextOptions> = {
    'iphone-15': devices['iPhone 15'], 'pixel-7': devices['Pixel 7'], 'galaxy-s24': devices['Galaxy S24'],
    'ipad-pro-11': devices['iPad Pro 11'], 'laptop-1440': { viewport: { width: 1440, height: 900 } }, 'desktop-1920': { viewport: { width: 1920, height: 1080 } },
  };
  fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
  for (const [deviceName, options] of Object.entries(list)) {
    const { defaultBrowserType: _ignored, ...contextOptions } = options as BrowserContextOptions & { defaultBrowserType?: string };
    const context = await browser.newContext(contextOptions);
    await context.route(BLOCK_EXTERNAL, route => route.abort());
    const page = await context.newPage();
    for (const p of PAGES) {
      await page.goto(base + p.file.replace(/index\.html$/, ''), { waitUntil: 'load' });
      await page.waitForTimeout(1200);
      const name = p.file.replace(/\/?index\.html$/, '').replace(/\//g, '_').replace('.html', '') || 'home';
      await page.screenshot({ path: path.join(OUT, 'screens', `${name}__${deviceName}.jpg`), type: 'jpeg', quality: 70 });
    }
    await context.close();
  }
}

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const server = process.argv.includes('--url') ? null : await serve(path.resolve('dist'));
const base = server ? server.url : arg('url', '');
const browser = await chromium.launch();
const report: Record<string, unknown> = { base, runs: RUNS, date: new Date().toISOString(), pages: {} };
try {
  for (const p of PAGES.filter(page => !ONLY.length || ONLY.includes(page.file))) {
    const url = base + p.file.replace(/index\.html$/, '');
    const mobile: RunResult[] = [];
    for (let i = 0; i < RUNS; i++) mobile.push(await measure(browser, url, true));
    const desktop = await measure(browser, url, false);
    const keys = ['fcp', 'lcp', 'cls', 'tbt', 'maxEventMs', 'loadMs'] as const;
    const mobileMedian = Object.fromEntries(keys.map(k => [k, median(mobile.map(r => r[k]))]));
    (report.pages as Record<string, unknown>)[p.file] = { mobileMedian, mobile, desktop, accessibility: await accessibility(browser, url) };
    console.log(p.file, JSON.stringify(mobileMedian));
  }
  if (!process.argv.includes('--no-screens')) await screenshots(browser, base);
} finally {
  await browser.close();
  await server?.close();
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(report, null, 1));
console.log(`Saved ${path.join(OUT, 'audit.json')}`);
