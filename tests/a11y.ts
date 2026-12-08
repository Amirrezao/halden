/**
 * Accessibility audit against WCAG 2.2 A and AA, run in a real browser on every page,
 * in light and dark, on a desktop and a phone. It checks what a machine can check well:
 * names, labels, alt text, headings, landmarks, ids, text contrast, target size (2.5.8),
 * focus that is visible and not hidden under the sticky header (2.4.7, 2.4.11), and
 * focusable content hidden from screen readers. The rest needs a person: see the README.
 *
 *   node tests/a11y.ts http://127.0.0.1:8090/halden/ [report.json]
 */
import { chromium, type Page } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:8090/halden/';
const OUT = process.argv[3];
const PAGES = ['', 'shop/', 'coffee/guji-natural/', 'coffee/nyeri-aa/', 'brew-guide/', 'about/', 'account/', 'find-my-roast/?batch=HB-0114', 'bag/', 'growers/', 'glossary/', 'journal/how-to-read-a-coffee-bag/', 'making-of/', 'this-page-was-never-brewed/'];
const SETUPS = [
    { name: 'desktop light', viewport: { width: 1280, height: 900 }, scheme: 'light' as const },
    { name: 'desktop dark', viewport: { width: 1280, height: 900 }, scheme: 'dark' as const },
    { name: 'phone light', viewport: { width: 390, height: 844 }, scheme: 'light' as const },
    // The device asks for more contrast: the stronger palette must pass too (7:1 is AAA, so 4.5:1 is still the bar here).
    { name: 'contrast light', viewport: { width: 1280, height: 900 }, scheme: 'light' as const, contrast: 'more' as const },
    { name: 'contrast dark', viewport: { width: 1280, height: 900 }, scheme: 'dark' as const, contrast: 'more' as const },
];

interface Issue { rule: string; page: string; setup: string; where: string; detail: string }

/** Runs inside the page: every static check, returning plain issue objects. */
function staticChecks(): { rule: string; where: string; detail: string }[] {
    const out: { rule: string; where: string; detail: string }[] = [];
    const describe = (el: Element) => {
        const id = el.id ? '#' + el.id : '';
        const act = el.getAttribute('data-act') ? '[data-act=' + el.getAttribute('data-act') + ']' : '';
        const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
        return el.tagName.toLowerCase() + id + act + cls;
    };
    const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden], [inert], dialog:not([open])');
    };
    const name = (el: Element): string => {
        const labelledby = el.getAttribute('aria-labelledby');
        if (labelledby) return labelledby.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ').trim();
        const aria = el.getAttribute('aria-label');
        if (aria) return aria.trim();
        if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
            const labels = el.labels ? [...el.labels].map((l) => l.textContent || '').join(' ').trim() : '';
            if (labels) return labels;
            return (el.getAttribute('title') || '').trim();
        }
        const text = (el.textContent || '').trim();
        if (text) return text;
        const img = el.querySelector('img[alt], svg[aria-label], [role=img][aria-label]');
        if (img) return (img.getAttribute('alt') || img.getAttribute('aria-label') || '').trim();
        return (el.getAttribute('title') || '').trim();
    };
    // 1.3.1 / 4.1.2: names and labels
    for (const el of document.querySelectorAll('a[href], button, [role=button], [role=link], [role=radio], [role=tab], [role=checkbox], [role=switch]')) {
        if (!visible(el) || el.closest('[aria-hidden=true]')) continue;
        if (!name(el)) out.push({ rule: '4.1.2 name', where: describe(el), detail: 'control has no accessible name' });
    }
    for (const el of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
        if (!visible(el) && !(el as HTMLInputElement).closest('label')) continue;
        if (!name(el)) out.push({ rule: '1.3.1 label', where: describe(el), detail: 'form field has no label' });
    }
    // 1.1.1: images
    for (const img of document.querySelectorAll('img')) {
        if (!img.hasAttribute('alt')) out.push({ rule: '1.1.1 alt', where: describe(img), detail: 'image has no alt attribute' });
    }
    for (const svg of document.querySelectorAll('svg[role=img]')) {
        if (!name(svg) && !svg.querySelector('title')) out.push({ rule: '1.1.1 alt', where: describe(svg), detail: 'svg role=img without a name' });
    }
    // 4.1.1-style hygiene: duplicate ids break labels and aria references
    const seen = new Map<string, number>();
    for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) || 0) + 1);
    for (const [id, n] of seen) if (n > 1) out.push({ rule: 'ids unique', where: '#' + id, detail: n + ' elements share this id' });
    for (const el of document.querySelectorAll('[aria-labelledby], [aria-describedby], [aria-controls]')) {
        for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
            for (const id of (el.getAttribute(attr) || '').split(/\s+/).filter(Boolean)) {
                if (!document.getElementById(id)) out.push({ rule: 'aria reference', where: describe(el), detail: attr + ' points to missing #' + id });
            }
        }
    }
    // 1.3.1 / 2.4.6: headings and landmarks
    const h1s = [...document.querySelectorAll('h1')].filter(visible);
    if (h1s.length !== 1) out.push({ rule: '2.4.6 headings', where: 'page', detail: h1s.length + ' visible h1 elements' });
    let last = 0;
    for (const h of document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')) {
        if (!visible(h) && !h.classList.contains('sr')) continue;
        const level = Number(h.tagName[1]);
        if (last && level > last + 1) out.push({ rule: '1.3.1 heading order', where: describe(h) + ' "' + (h.textContent || '').trim().slice(0, 40) + '"', detail: 'jumps from h' + last + ' to h' + level });
        last = level;
    }
    if (document.querySelectorAll('main').length !== 1) out.push({ rule: '1.3.1 landmarks', where: 'page', detail: document.querySelectorAll('main').length + ' main elements' });
    if (!document.documentElement.lang) out.push({ rule: '3.1.1 language', where: 'html', detail: 'no lang attribute' });
    // 4.1.2: focusable things inside aria-hidden
    for (const el of document.querySelectorAll('[aria-hidden=true] a[href], [aria-hidden=true] button, [aria-hidden=true] input, [aria-hidden=true] [tabindex]:not([tabindex="-1"])')) {
        if (visible(el) && (el as HTMLElement).tabIndex >= 0) out.push({ rule: '4.1.2 hidden focus', where: describe(el), detail: 'focusable element inside aria-hidden' });
    }
    // 2.5.8: target size, 24 by 24 CSS pixels, or enough space around it. Links inside a
    // sentence are exempt (the inline exception).
    const targets = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, [role=button], [role=radio], [role=tab], summary')].filter(visible);
    const rects = targets.map((t) => t.getBoundingClientRect());
    targets.forEach((t, i) => {
        const r = rects[i];
        if (r.width >= 24 && r.height >= 24) return;
        const s = getComputedStyle(t);
        if (s.display === 'inline' && t.closest('p, li, dd, figcaption, td, label')) return;
        if (t instanceof HTMLInputElement && (t.type === 'radio' || t.type === 'checkbox') && t.closest('label')) return;
        if (t instanceof HTMLInputElement && t.type === 'range') return;
        // Spacing exception: a 24 px circle centred on the target must not touch another target.
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const crowded = rects.some((o, j) => j !== i && !targets[j].contains(t) && !t.contains(targets[j]) && Math.hypot(Math.max(o.left - cx, 0, cx - o.right), Math.max(o.top - cy, 0, cy - o.bottom)) < 12);
        if (crowded) out.push({ rule: '2.5.8 target size', where: describe(t), detail: Math.round(r.width) + ' x ' + Math.round(r.height) + ' px and crowded' });
    });
    // 1.4.3: text contrast, on text with a solid background behind it
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (css: string): [number, number, number, number] => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = '#000';
        ctx.fillStyle = css;
        ctx.fillRect(0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const lum = ([r, g, b]: number[]) => {
        const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const backgroundOf = (el: Element): number[] | null => {
        let layers: [number, number, number, number][] = [];
        for (let n: Element | null = el; n; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.backgroundImage !== 'none' && !s.backgroundImage.startsWith('linear-gradient(rgba(0, 0, 0, 0)')) return null;
            if (n.tagName === 'IMG' || n.tagName === 'PICTURE' || n.tagName === 'CANVAS' || n.tagName === 'VIDEO') return null;
            const c = rgba(s.backgroundColor);
            if (c[3] > 0) layers.push(c);
            if (c[3] >= 0.99) break;
            if (s.backdropFilter && s.backdropFilter !== 'none') return null;
        }
        // Text sitting over a picture or the 3D canvas cannot be measured this way.
        let base = [255, 255, 255];
        if (!layers.length || layers[layers.length - 1][3] < 0.99) return null;
        layers = layers.reverse();
        for (const [r, g, b, a] of layers) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)];
        return base;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const done = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        if (!el || done.has(el) || !(node.textContent || '').trim()) continue;
        done.add(el);
        if (!visible(el) || el.closest('[aria-hidden=true], .sr, svg, button:disabled, [disabled]')) continue;
        const s = getComputedStyle(el);
        const fg = rgba(s.color);
        if (fg[3] === 0) continue;
        const bg = backgroundOf(el);
        if (!bg) continue;
        const opacity = [...(function* () { for (let n: Element | null = el; n; n = n.parentElement) yield Number(getComputedStyle(n).opacity); })()].reduce((a, b) => a * b, 1);
        if (opacity < 0.98) continue;
        const a = fg[3];
        const mixed = [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
        const l1 = lum(mixed), l2 = lum(bg);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const size = parseFloat(s.fontSize);
        const bold = Number(s.fontWeight) >= 700;
        const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
        if (ratio < need - 0.05) out.push({ rule: '1.4.3 contrast', where: describe(el) + ' "' + (node.textContent || '').trim().slice(0, 30) + '"', detail: ratio.toFixed(2) + ':1, needs ' + need + ':1' });
    }
    return out;
}

/** 2.4.7 and 2.4.11: tab through the page; each focused control must show a visible change
    and must not end up hidden under the sticky header. */
async function focusChecks(page: Page): Promise<{ rule: string; where: string; detail: string }[]> {
    const out: { rule: string; where: string; detail: string }[] = [];
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    const seen = new Set<string>();
    for (let i = 0; i < 70; i++) {
        await page.keyboard.press('Tab');
        const r = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return null;
            const desc = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.getAttribute('data-act') ? '[data-act=' + el.getAttribute('data-act') + ']' : '') + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30) + '"';
            const s = getComputedStyle(el);
            // SVG controls draw their ring as a stroke on the shape inside the group.
            const shape = el instanceof SVGElement ? el.querySelector('path, circle, rect') : null;
            const stroked = !!shape && getComputedStyle(shape).stroke !== 'none' && parseFloat(getComputedStyle(shape).strokeWidth) >= 3;
            const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' || stroked;
            const rect = el.getBoundingClientRect();
            const header = document.querySelector('.site-header, header.nav, header') as HTMLElement | null;
            let hidden = false;
            if (header && !header.contains(el) && getComputedStyle(header).position.match(/sticky|fixed/)) {
                const h = header.getBoundingClientRect();
                hidden = rect.bottom <= h.bottom + 1 && rect.top >= h.top - 1 && rect.left >= h.left - 1 && rect.right <= h.right + 1;
            }
            return { desc, ring, hidden, w: rect.width };
        });
        if (!r || r.w === 0) continue;
        if (seen.has(r.desc)) continue;
        seen.add(r.desc);
        if (!r.ring) out.push({ rule: '2.4.7 focus visible', where: r.desc, detail: 'no outline or ring when focused' });
        if (r.hidden) out.push({ rule: '2.4.11 focus not obscured', where: r.desc, detail: 'focused control is entirely under the sticky header' });
    }
    return out;
}

const browser = await chromium.launch();
const issues: Issue[] = [];
for (const setup of SETUPS) {
    const context = await browser.newContext({ viewport: setup.viewport, colorScheme: setup.scheme, reducedMotion: 'reduce', contrast: 'contrast' in setup ? setup.contrast : 'no-preference' });
    await context.addInitScript((scheme) => { try { localStorage.setItem('halden-theme', scheme); } catch { /* private mode */ } }, setup.scheme);
    const page = await context.newPage();
    for (const path of PAGES) {
        await page.goto(BASE + path, { waitUntil: 'load' });
        // Wait until the site stylesheet is parsed and applied; a half-loaded page
        // would report default link colours as contrast failures.
        await page.waitForFunction(() => [...document.styleSheets].some((s) => {
            try { return !!s.href && s.href.includes('/assets/') && s.cssRules.length > 0; } catch { return false; }
        }) && getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)');
        await page.waitForTimeout(500);
        for (const i of await page.evaluate(staticChecks)) issues.push({ ...i, page: '/' + path, setup: setup.name });
        if (setup.name === 'desktop light' || setup.name === 'phone light' || setup.name === 'contrast light') for (const i of await focusChecks(page)) issues.push({ ...i, page: '/' + path, setup: setup.name });
    }
    await context.close();
}
await browser.close();

// The same problem on several pages or setups is one problem: group it.
const grouped = new Map<string, Issue & { count: number; pages: Set<string> }>();
for (const i of issues) {
    const key = i.rule + '|' + i.where.replace(/ ".*$/, '') + '|' + i.detail;
    const g = grouped.get(key) || { ...i, count: 0, pages: new Set<string>() };
    g.count++;
    g.pages.add(i.page + ' (' + i.setup + ')');
    grouped.set(key, g);
}
const list = [...grouped.values()].sort((a, b) => a.rule.localeCompare(b.rule));
for (const g of list) console.log(g.rule.padEnd(26) + g.where.slice(0, 70).padEnd(72) + g.detail + '  ×' + g.count + '  ' + [...g.pages][0]);
console.log('\n' + issues.length + ' findings, ' + list.length + ' distinct, across ' + PAGES.length + ' pages × ' + SETUPS.length + ' setups');
if (OUT) writeFileSync(OUT, JSON.stringify(list.map((g) => ({ ...g, pages: [...g.pages] })), null, 2));
process.exitCode = issues.length ? 1 : 0;
