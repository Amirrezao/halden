/**
 * Performance budget check. Fails (exit 1) when the built site grows past budget.json.
 *
 * usage: node scripts/budget.ts [--audit audit-output/audit.json] [--inp inp.json]
 *
 * Always checks sizes in dist/ (gzip, as GitHub Pages serves them):
 *   - the core script and the stylesheet every page loads,
 *   - for each prerendered page: its HTML, the scripts it loads at start, and the
 *     "critical bytes" (HTML + CSS + start-up scripts),
 *   - the image each page preloads for its largest paint,
 *   - the three.js chunks, which only load for the 3D views.
 * With --audit it also checks lab Web Vitals per page (LCP, CLS, TBT medians), and with
 * --inp the slowest interaction from tests/inp.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PAGES } from './pages.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const budget = JSON.parse(fs.readFileSync(path.join(ROOT, 'budget.json'), 'utf8')) as {
    sizes: Record<string, number>; vitals: { lcpMs: number; cls: number; tbtMs: number }; inpMs: number;
};
const arg = (name: string): string | null => {
    const i = process.argv.indexOf('--' + name);
    return i > 0 ? process.argv[i + 1] ?? null : null;
};

const gz = (file: string): number => zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length / 1024;
const kb = (n: number): string => n.toFixed(1) + ' KB';
const rows: { check: string; value: string; limit: string; ok: boolean }[] = [];
const check = (name: string, value: number, limit: number, show = kb) => rows.push({ check: name, value: show(value), limit: show(limit), ok: value <= limit });

const assets = fs.readdirSync(path.join(DIST, 'assets'));
const core = assets.find((f) => /^app\.[A-Z0-9]+\.js$/.test(f));
const css = assets.find((f) => /^app\.[a-f0-9]+\.css$/.test(f));
if (!core || !css) throw new Error('Build dist/ first (npm run build).');
check('Core script', gz(path.join(DIST, 'assets', core)), budget.sizes.coreScriptKB);
const cssKB = gz(path.join(DIST, 'assets', css));
check('Stylesheet', cssKB, budget.sizes.stylesheetKB);

const three = assets.filter((f) => /^(bag-scene|roast-scene|chunk)\./.test(f) && fs.statSync(path.join(DIST, 'assets', f)).size > 200_000);
check('three.js chunks (3D views only)', three.reduce((sum, f) => sum + gz(path.join(DIST, 'assets', f)), 0), budget.sizes.threeChunksKB);

let worstScript = { kb: 0, page: '' };
let worstHtml = { kb: 0, page: '' };
let worstCritical = { kb: 0, page: '' };
let worstImage = { kb: 0, page: '' };
for (const page of PAGES) {
    const file = path.join(DIST, page.file);
    const html = fs.readFileSync(file, 'utf8');
    const htmlKB = gz(file);
    // Scripts the page asks for at start: the module entry and its modulepreloads.
    const scripts = new Set<string>();
    for (const m of html.matchAll(/<(?:script[^>]+src|link[^>]+rel="modulepreload"[^>]+href)="([^"]+\.js)"/g)) {
        scripts.add(path.basename(m[1]!));
    }
    const scriptKB = [...scripts].reduce((sum, f) => sum + (fs.existsSync(path.join(DIST, 'assets', f)) ? gz(path.join(DIST, 'assets', f)) : 0), 0);
    const critical = htmlKB + cssKB + scriptKB;
    if (scriptKB > worstScript.kb) worstScript = { kb: scriptKB, page: page.file };
    if (htmlKB > worstHtml.kb) worstHtml = { kb: htmlKB, page: page.file };
    if (critical > worstCritical.kb) worstCritical = { kb: critical, page: page.file };
    if (page.preload) {
        const image = path.join(DIST, page.preload);
        const imageKB = fs.existsSync(image) ? fs.statSync(image).size / 1024 : 0;
        if (imageKB > worstImage.kb) worstImage = { kb: imageKB, page: page.file };
    }
}
check('Start-up scripts, heaviest page (' + worstScript.page + ')', worstScript.kb, budget.sizes.largestPageScriptKB);
check('HTML, heaviest page (' + worstHtml.page + ')', worstHtml.kb, budget.sizes.largestHtmlKB);
check('Critical bytes, heaviest page (' + worstCritical.page + ')', worstCritical.kb, budget.sizes.criticalBytesPerPageKB);
check('Largest-paint image (' + worstImage.page + ')', worstImage.kb, budget.sizes.lcpImageKB);

const auditFile = arg('audit');
if (auditFile) {
    const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8')) as { pages: Record<string, { mobileMedian: { lcp: number; cls: number; tbt: number } }> };
    const ms = (n: number) => Math.round(n) + ' ms';
    for (const [file, result] of Object.entries(audit.pages)) {
        const m = result.mobileMedian;
        check('LCP ' + file, m.lcp, budget.vitals.lcpMs, ms);
        check('CLS ' + file, m.cls, budget.vitals.cls, (n) => n.toFixed(3));
        check('TBT ' + file, m.tbt, budget.vitals.tbtMs, ms);
    }
}
const inpFile = arg('inp');
if (inpFile) {
    const inp = JSON.parse(fs.readFileSync(inpFile, 'utf8')) as { inp: number };
    check('INP, slowest control (lab)', inp.inp, budget.inpMs, (n) => Math.round(n) + ' ms');
}

const width = Math.max(...rows.map((r) => r.check.length)) + 2;
for (const r of rows) console.log((r.ok ? 'ok    ' : 'OVER  ') + r.check.padEnd(width) + r.value.padStart(10) + '  / ' + r.limit);
const over = rows.filter((r) => !r.ok);
console.log(over.length ? `\n${over.length} over budget` : '\nAll within budget');
process.exit(over.length ? 1 : 0);
