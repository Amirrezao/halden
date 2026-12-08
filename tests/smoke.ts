/**
 * Interaction smoke test: walks through the main journeys and records the page after each step.
 * usage: node tests/smoke.ts <site-url> <out.json>
 * Two runs (for example before and after a refactor) can be compared step by step.
 */
import { chromium, type Page } from 'playwright';
import fs from 'node:fs';

const [base = 'http://127.0.0.1:8080/halden/', out = 'smoke.json'] = process.argv.slice(2);

const normalise = (html: string): string => html
  .replace(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]* \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*/g, 'DATE')
  .replace(/HAL-[A-Z]+-\d{3}/g, 'CODE').replace(/HL-\d{5}/g, 'ORDER')
  .replace(/view-transition-name: ?[a-z]*;?/g, '');

async function snap(page: Page, label: string, steps: { label: string; url: string; app: string }[]): Promise<void> {
  await page.waitForTimeout(250);
  const app = await page.evaluate(() => document.getElementById('app')?.innerHTML ?? '');
  steps.push({ label, url: new URL(page.url()).pathname, app: normalise(app) });
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
const steps: { label: string; url: string; app: string }[] = [];
const click = async (selector: string, label: string) => { await page.locator(selector).first().click(); await snap(page, label, steps); };

await page.goto(base, { waitUntil: 'load' }); await snap(page, 'home', steps);
await click('[data-quiz="q1"][value="espresso"]', 'quiz brew = espresso');
await click('.tq-form [type="submit"]', 'quiz next');
await click('[data-quiz="q2"][value="nutty"]', 'quiz flavour = nutty');
await click('.tq-form [type="submit"]', 'quiz next');
await click('[data-quiz="q3"][value="milk"]', 'quiz milk');
await click('.tq-form [type="submit"]', 'quiz next');
await click('[data-quiz="q4"][value="mellow"]', 'quiz mellow');
await click('.tq-form [type="submit"]', 'quiz result');
await click('[data-act="recadd"]', 'add quiz match');
await click('[data-act="fgift"]', 'flight as gift');
await page.fill('#g-fTo', 'Sam'); await snap(page, 'gift to Sam', steps);
await click('[data-act="flightadd"]', 'add flight');
await click('[data-act="shop"]', 'shop');
await click('[data-act="filter"][data-val="espresso"]', 'filter espresso');
await click('[data-act="sort"][data-val="price"]', 'sort by price');
await click('[data-act="fclear"]', 'clear filters');
await click('[data-act="qv"][data-id="c2"]', 'quick view');
await click('[data-act="qvsize"][data-val="1000"]', 'quick view 1 kg');
await click('[data-act="qvadd"]', 'quick view add');
await click('[data-act="open"][data-id="c1"]', 'open product');
await click('[data-act="ptype"][data-val="sub"]', 'subscribe');
await click('[data-act="pqty"][data-val="1"]', 'quantity +1');
await click('[data-act="padd"]', 'add product');
await click('[data-act="pview"][data-val="bag"]', '3D bag view');
await page.focus('[data-bag3d]'); await page.keyboard.press('ArrowRight'); await snap(page, 'turn bag', steps);
await click('[data-act="rvstar"][data-val="4"]', 'review stars');
await page.fill('#rv-text', 'Bright and juicy.'); await snap(page, 'review text', steps);
await page.locator('form[data-form="review"] button[type="submit"]').click(); await snap(page, 'post review', steps);
await click('[data-act="batchtry"]', 'batch from product');
await click('[data-act="brew"]', 'brew guide');
await click('[data-act="method"][data-val="chemex"]', 'method chemex');
await click('[data-act="brewstep"][data-val="1"]', 'brew amount +10 g');
await click('[data-act="brewbasis"][data-val="coffee"]', 'start from coffee');
await page.fill('#bw-amt', '22'); await page.keyboard.press('Tab'); await snap(page, 'type coffee amount', steps);
await page.focus('#bw-ratio'); await page.keyboard.press('ArrowRight'); await snap(page, 'ratio slider', steps);
await page.focus('#gr-um'); await page.keyboard.press('ArrowLeft'); await snap(page, 'grind slider', steps);
await click('.cp-cell[data-val="3"]', 'compass sour');
await click('[data-act="compassapply"]', 'apply compass advice');
await click('[data-act="about"]', 'about');
await click('[data-act="origin"][data-val="c3"]', 'origin pin Kenya');
await click('[data-act="cart"]', 'bag');
await click('[data-act="lineplus"]', 'line plus');
await click('[data-act="lineminus"]', 'line minus');
await click('[data-act="checkout"]', 'checkout');
for (const [field, value] of [['email', 'a@b.co'], ['first', 'Ada'], ['last', 'L'], ['address', '1 Road'], ['city', 'Leeds'], ['post', 'LS1']]) await page.fill(`#f-${field}`, value);
await snap(page, 'details filled', steps);
await click('[data-form="co-details"] [type="submit"]', 'to delivery');
await click('[data-act="ship"][data-val="express"]', 'express');
await click('[data-act="next2"]', 'to payment');
await click('[data-act="filltest"]', 'test card');
await click('[data-form="co-pay"] [type="submit"]', 'pay');
await click('[data-act="account"]', 'account');
await click('[data-act="rate"][data-val="c3:5"]', 'rate a bag');
await click('[data-act="subskip"]', 'skip delivery');
await click('[data-act="substep"][data-val="2"]', 'plan step 3');
await click('[data-sub="freq"][value="4"]', 'every 4 weeks');
await click('[data-act="subsave"]', 'save plan');
await click('[data-act="theme"]', 'dark mode');
await click('[data-act="back"]', 'back link');
await page.goBack(); await snap(page, 'browser back', steps);

await browser.close();
fs.writeFileSync(out, JSON.stringify({ errors, steps }, null, 1));
console.log(`${steps.length} steps, ${errors.length} page errors`);
