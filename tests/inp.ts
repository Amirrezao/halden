/**
 * Interaction to Next Paint, measured in the lab on a phone-sized, CPU-throttled page.
 *
 * usage: node tests/inp.ts <site-url> [out.json] [--cpu=4] [--runs=5] [--budget=150] [--only=label]
 *
 * Each run taps through the site's main controls the way a visitor would (quiz, filters,
 * flavour wheel, quick view, product options, brew controls, the bag) and reads the
 * browser's own Event Timing entries: for every interaction, the longest event duration
 * from the input to the next paint, split into input delay, processing and presentation.
 * The CPU is slowed with the same throttling DevTools uses (4x is its "mid-tier mobile"),
 * on the same 412 px, 1.75x screen as the lab audit and Lighthouse's mobile profile.
 *
 * The page's INP is its slowest interaction (with fewer than 50 interactions no outlier
 * is dropped). Each control's value is the 75th percentile of its runs, so one noisy
 * sample does not fail the check. Exits with 1 when any control is over the budget.
 */
import { chromium, type Page } from 'playwright';
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (name: string, fallback: number): number => {
    const hit = args.find((a) => a.startsWith('--' + name + '='));
    return hit ? Number(hit.split('=')[1]) : fallback;
};
const [base = 'http://127.0.0.1:8080/halden/', out] = args.filter((a) => !a.startsWith('--'));
const CPU = flag('cpu', 4);
const RUNS = flag('runs', 5);
const BUDGET = flag('budget', 150);
/** --only=text keeps the steps whose label contains it (the page steps leading to them still run). */
const ONLY = args.find((a) => a.startsWith('--only='))?.slice(7) ?? '';

interface Sample { label: string; latency: number; input: number; processing: number; presentation: number }

/** Collects Event Timing entries in the page from the very start. */
function installObserver(): void {
    const w = window as unknown as { __events: { id: number; start: number; duration: number; pStart: number; pEnd: number; type: string }[] };
    w.__events = [];
    new PerformanceObserver((list) => {
        for (const e of list.getEntries() as PerformanceEventTiming[]) {
            if (!e.interactionId) continue;
            w.__events.push({ id: e.interactionId, start: e.startTime, duration: e.duration, pStart: e.processingStart, pEnd: e.processingEnd, type: e.name });
        }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
}

/** Tap a control and return the slowest interaction it caused. */
async function measure(page: Page, selector: string, label: string): Promise<Sample | null> {
    const before = await page.evaluate(() => (window as unknown as { __events: unknown[] }).__events.length);
    const target = page.locator(selector).first();
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    // A raw touch at the control's centre: locator.tap() would also run Playwright's own
    // hit-target checks inside the page, which shows up as extra processing time.
    const box = await target.boundingBox();
    if (!box) throw new Error('not visible');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    // Event Timing reports after the next paint; give a throttled page time to get there.
    await page.waitForTimeout(700);
    const events = await page.evaluate((from) => (window as unknown as { __events: { id: number; start: number; duration: number; pStart: number; pEnd: number }[] }).__events.slice(from), before);
    if (!events.length) return { label, latency: 0, input: 0, processing: 0, presentation: 0 };
    // Group by interaction; an interaction's latency is its longest event.
    const byId = new Map<number, typeof events>();
    for (const e of events) byId.set(e.id, [...(byId.get(e.id) ?? []), e]);
    let worst: Sample | null = null;
    for (const group of byId.values()) {
        const longest = group.reduce((a, b) => (b.duration > a.duration ? b : a));
        const start = Math.min(...group.map((e) => e.start));
        const pStart = Math.min(...group.map((e) => e.pStart));
        const pEnd = Math.max(...group.map((e) => e.pEnd));
        const sample = { label, latency: longest.duration, input: pStart - start, processing: pEnd - pStart, presentation: Math.max(0, start + longest.duration - pEnd) };
        if (!worst || sample.latency > worst.latency) worst = sample;
    }
    return worst;
}

const STEPS: [path: string | null, selector: string, label: string][] = [
    ['', '[data-quiz="q1"][value="espresso"]', 'Quiz: pick an answer'],
    [null, '.tq-form [type="submit"]', 'Quiz: next question'],
    [null, '[data-act="theme"]', 'Dark mode switch'],
    [null, '[data-act="theme"]', 'Light mode switch'],
    [null, 'header [data-act="shop"]', 'Go to the shop'],
    [null, '[data-act="filter"][data-val="espresso"]', 'Shop: filter'],
    [null, '[data-act="sort"][data-val="price"]', 'Shop: sort'],
    [null, 'g[data-act="fnote"]', 'Flavour wheel: pick a note'],
    [null, '[data-act="fclear"]', 'Flavour wheel: clear'],
    [null, '[data-act="qv"][data-id="c2"]', 'Open quick view'],
    [null, '[data-act="qvsize"][data-val="1000"]', 'Quick view: size'],
    [null, '[data-act="qvadd"]', 'Quick view: add to bag'],
    [null, '[data-act="open"][data-id="c1"]', 'Open a coffee page'],
    [null, '[data-act="ptype"][data-val="sub"]', 'Product: subscribe'],
    [null, '[data-act="pqty"][data-val="1"]', 'Product: quantity'],
    [null, '[data-act="padd"]', 'Product: add to bag'],
    [null, 'header [data-act="cart"]', 'Open the bag'],
    [null, '[data-act="lineplus"]', 'Bag: one more'],
    [null, '[data-act="lineminus"]', 'Bag: one fewer'],
    ['brew-guide/', '[data-act="method"][data-val="chemex"]', 'Brew: method'],
    [null, '[data-act="brewstep"][data-val="1"]', 'Brew: +10 g'],
    [null, '[data-act="timertoggle"]', 'Brew: start timer'],
    [null, '[data-act="timertoggle"]', 'Brew: pause timer'],
];

const browser = await chromium.launch();
const all: Sample[] = [];
for (let run = 0; run < RUNS; run++) {
    const context = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
    await context.addInitScript(installObserver);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    for (const [path, selector, label] of STEPS) {
        if (path !== null) {
            await page.goto(base + path, { waitUntil: 'load' });
            await page.waitForTimeout(1200);
        }
        const sample = await measure(page, selector, label).catch((error: Error) => {
            console.log('  could not run "' + label + '": ' + error.message.split('\n')[0]);
            return null;
        });
        if (sample && (!ONLY || label.includes(ONLY))) all.push(sample);
    }
    await context.close();
}
await browser.close();

const p75 = (values: number[]): number => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.75) - 1)] ?? 0;
};
const rows = [...new Set(all.map((s) => s.label))].map((label) => {
    const runs = all.filter((s) => s.label === label);
    const pick = (key: keyof Omit<Sample, 'label'>) => Math.round(p75(runs.map((s) => s[key])));
    return { label, latency: pick('latency'), input: pick('input'), processing: pick('processing'), presentation: pick('presentation') };
});
const inp = Math.max(...rows.map((r) => r.latency));
console.log(`\nINP lab test: phone 412×823, CPU ${CPU}× slower, ${RUNS} runs, 75th percentile per control\n`);
console.log('control'.padEnd(30) + 'latency  input  processing  presentation');
for (const r of rows) {
    console.log(r.label.padEnd(30) + (r.latency + ' ms').padStart(7) + (r.input + '').padStart(7) + (r.processing + '').padStart(12) + (r.presentation + '').padStart(14) + (r.latency > BUDGET ? '  over budget' : ''));
}
console.log(`\nINP ${inp} ms (budget ${BUDGET} ms)`);
if (out) fs.writeFileSync(out, JSON.stringify({ cpu: CPU, runs: RUNS, budget: BUDGET, inp, rows }, null, 2));
process.exit(inp > BUDGET ? 1 : 0);
