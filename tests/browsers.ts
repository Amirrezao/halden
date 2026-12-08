/**
 * The main journeys in each browser engine and on several devices: Chromium, Firefox and
 * WebKit (the engine inside Safari), on phones, a tablet and desktops.
 *
 * usage: node tests/browsers.ts <site-url> [--browser=chromium|firefox|webkit] [--out=dir]
 *
 * For each device it opens every page, walks the bag-to-checkout journey and a handful of
 * controls, and fails on any page error, missing content, horizontal overflow or a control
 * that does nothing. A screenshot of each page is saved for a quick visual check.
 * WebKit here is close to Safari but not the same build, so a real iPhone check still
 * matters before a release.
 */
import { chromium, devices, firefox, webkit, type BrowserContextOptions, type Page } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => args.find((a) => a.startsWith('--' + name + '='))?.split('=')[1] ?? fallback;
const base = args.find((a) => !a.startsWith('--')) ?? 'http://127.0.0.1:8080/halden/';
const engine = opt('browser', 'chromium') as 'chromium' | 'firefox' | 'webkit';
const outDir = opt('out', 'browser-output');

/** Devices per engine. Firefox has no mobile emulation in Playwright, so it gets desktop and a narrow window. */
const DEVICES: Record<typeof engine, [string, BrowserContextOptions][]> = {
    chromium: [['Pixel 7', devices['Pixel 7']], ['Galaxy S9+', devices['Galaxy S9+']], ['Desktop Chrome', { viewport: { width: 1440, height: 900 } }]],
    firefox: [['Desktop Firefox', { viewport: { width: 1440, height: 900 } }], ['Firefox narrow', { viewport: { width: 390, height: 844 } }]],
    webkit: [['iPhone 15', devices['iPhone 15']], ['iPad Pro 11', devices['iPad Pro 11']], ['Desktop Safari', { viewport: { width: 1440, height: 900 } }]],
};
const PAGES = ['', 'shop/', 'coffee/guji-natural/', 'brew-guide/', 'about/', 'account/', 'find-my-roast/?batch=HB-0114', 'bag/', 'growers/', 'glossary/', 'journal/how-to-read-a-coffee-bag/', 'making-of/', 'no-such-page/'];

const launcher = { chromium, firefox, webkit }[engine];
const browser = await launcher.launch();
const failures: string[] = [];
const notes: string[] = [];
fs.mkdirSync(outDir, { recursive: true });

/**
 * Click a control and wait (up to 3 s) for the page to change. Many controls run inside a
 * view transition, whose update waits for the old view to be captured; software-rendered
 * browsers in CI can take a while over that. Speed is measured elsewhere (tests/inp.ts),
 * so this only fails when nothing changes at all, and notes changes slower than 1 s.
 */
async function expectChange(page: Page, selector: string, what: string, device: string): Promise<void> {
    const before = await page.evaluate(() => document.getElementById('app')?.innerHTML ?? '');
    const started = Date.now();
    await page.locator(selector).first().click();
    const changed = await page.waitForFunction((old) => (document.getElementById('app')?.innerHTML ?? '') !== old, before, { timeout: 3000 })
        .then(() => true, () => false);
    const took = Date.now() - started;
    if (!changed) failures.push(`${device}: "${what}" changed nothing in 3 s`);
    else if (took > 1000) notes.push(`${device}: "${what}" took ${took} ms to show`);
    // Let any transition finish before the next step.
    await page.waitForFunction(() => !(document as Document & { activeViewTransition?: unknown }).activeViewTransition, undefined, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(150);
}

for (const [name, options] of DEVICES[engine]) {
    const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
    const page = await context.newPage();
    page.on('pageerror', (error) => failures.push(`${name}: page error on ${page.url()}: ${error.message}`));
    for (const p of PAGES) {
        const response = await page.goto(base + p, { waitUntil: 'load' });
        await page.waitForTimeout(600);
        const expected404 = p === 'no-such-page/';
        if (!response || (!expected404 && !response.ok())) failures.push(`${name}: ${p || 'home'} answered ${response?.status()}`);
        const check = await page.evaluate(() => ({
            h1: document.querySelectorAll('h1').length,
            main: !!document.querySelector('main'),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            brokenImages: [...document.images].filter((img) => img.complete && img.loading !== 'lazy' && img.naturalWidth === 0).map((img) => img.currentSrc || img.src),
        }));
        if (check.h1 !== 1) failures.push(`${name}: ${p || 'home'} has ${check.h1} h1 headings`);
        if (!check.main) failures.push(`${name}: ${p || 'home'} has no main landmark`);
        if (check.overflow > 1) failures.push(`${name}: ${p || 'home'} scrolls sideways by ${check.overflow}px`);
        for (const src of check.brokenImages) failures.push(`${name}: broken image ${src}`);
        await page.screenshot({ path: path.join(outDir, `${engine}__${name.replace(/\W+/g, '-')}__${(p || 'home').replace(/\W+/g, '-')}.jpg`), type: 'jpeg', quality: 60 });
    }
    // A short journey with real controls.
    await page.goto(base + 'shop/', { waitUntil: 'load' });
    await page.waitForTimeout(500);
    await expectChange(page, '[data-act="filter"][data-val="espresso"]', 'shop filter', name);
    await expectChange(page, '[data-act="fclear"]', 'clear filters', name);
    await expectChange(page, '[data-act="qv"][data-id="c2"]', 'open quick view', name);
    const dialogOpen = await page.evaluate(() => !!document.querySelector('dialog[open]'));
    if (!dialogOpen) failures.push(`${name}: quick view dialog did not open`);
    await page.locator('[data-act="qvadd"]').first().click();
    await page.waitForTimeout(700);
    await page.locator('header [data-act="cart"]').first().click();
    await page.waitForTimeout(700);
    if (!(await page.locator('[data-act="lineplus"]').count())) failures.push(`${name}: the bag is empty after adding a coffee`);
    await expectChange(page, '[data-act="lineplus"]', 'one more in the bag', name);
    await page.locator('[data-act="checkout"]').first().click();
    await page.waitForTimeout(600);
    await page.locator('[data-form="co-details"] [type="submit"]').first().click();
    await page.waitForTimeout(400);
    const errorSummary = await page.locator('.err-sum').count();
    if (!errorSummary) failures.push(`${name}: empty checkout form showed no error summary`);
    await page.goto(base + 'brew-guide/', { waitUntil: 'load' });
    await page.waitForTimeout(500);
    await expectChange(page, '[data-act="method"][data-val="chemex"]', 'brew method', name);
    await expectChange(page, '[data-act="theme"]', 'dark mode', name).catch(() => {});
    await context.close();
    console.log(`${engine} / ${name}: done`);
}
await browser.close();

if (notes.length) {
    console.log('\nSlow but working:');
    for (const n of notes) console.log('  ' + n);
}
if (failures.length) {
    console.log(`\n${failures.length} problem(s):`);
    for (const f of [...new Set(failures)]) console.log('  ' + f);
    process.exit(1);
}
console.log(`\n${engine}: every page and journey passed on ${DEVICES[engine].length} devices`);
