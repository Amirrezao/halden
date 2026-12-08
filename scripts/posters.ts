/**
 * Posters: render each coffee's 3D bag at build time and save it as a still image.
 *
 * The bag is drawn by the site itself, in headless Chromium, from the built product page:
 * the page switches to its 3D view, the bag is lifted onto a 1200 x 630 stage with the
 * coffee's name and notes, and the frame is saved as JPEG. Today these are the share
 * images for product pages (LinkedIn, Slack, iMessage previews show the bag instead of a
 * stock photo). When the machine running the build can draw WebGL, the poster shows the
 * WebGL bag; otherwise it falls back to the CSS bag.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { PAGES, BASE_PATH } from './pages.ts';
import { serve } from './serve.ts';

export const POSTER_SIZE = { width: 1200, height: 630 };

/** Turns the product page into a poster. Runs in the page, so it uses DOM types only. */
function stagePoster(): void {
    const wrap = document.querySelector<HTMLElement>('.b3-wrap');
    const name = document.querySelector('main h1')?.textContent?.trim() ?? '';
    const notes = document.querySelector('main .serif')?.textContent?.trim() ?? '';
    // "No. 03 / Filter roast": the line above the name, not the breadcrumb.
    const no = [...document.querySelectorAll('main .mono')].map((el) => el.textContent?.trim() ?? '').find((t) => /^No\. /.test(t)) ?? '';
    if (!wrap) throw new Error('3D bag not found on the page');
    const stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;inset:0;z-index:999;display:grid;grid-template-columns:600px 1fr;align-items:center;background:var(--espresso);color:var(--paper);font-family:var(--font-sans)';
    const bagSide = document.createElement('div');
    bagSide.style.cssText = 'height:630px;display:grid;place-items:center;background:' + getComputedStyle(wrap).backgroundImage;
    // The CSS bag is drawn small, so it is scaled up; the WebGL bag is re-rendered at size.
    const webgl = !!wrap.querySelector('.b3-gl.ready');
    wrap.style.cssText += ';width:600px;height:600px;max-width:none;aspect-ratio:auto;background:none;border-radius:0;box-shadow:none' + (webgl ? '' : ';scale:1.2');
    wrap.querySelectorAll<HTMLElement>('.b3-hint, .b3-studio').forEach((el) => el.remove());
    bagSide.appendChild(wrap);
    const text = document.createElement('div');
    text.style.cssText = 'padding:0 64px 0 56px;display:flex;flex-direction:column;gap:22px';
    const line = (content: string, css: string) => {
        const el = document.createElement('div');
        el.textContent = content;
        el.style.cssText = css;
        text.appendChild(el);
    };
    line(no, 'font-family:var(--font-mono);font-size:20px;letter-spacing:.14em;text-transform:uppercase;opacity:.75');
    line(name, 'font-weight:700;font-size:76px;line-height:.95;letter-spacing:-.045em');
    line(notes, 'font-family:var(--font-serif);font-style:italic;font-size:40px;line-height:1.1');
    line('Halden Coffee Roasters', 'margin-top:26px;font-weight:800;font-size:26px;letter-spacing:-.04em');
    stage.append(bagSide, text);
    document.body.appendChild(stage);
}

export async function renderPosters({ dist }: { dist: string }): Promise<string[]> {
    const outDir = path.join(dist, 'img', 'share');
    fs.mkdirSync(outDir, { recursive: true });
    const server = await serve(dist, BASE_PATH);
    const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
    const written: string[] = [];
    try {
        const context = await browser.newContext({ viewport: POSTER_SIZE, deviceScaleFactor: 1, reducedMotion: 'reduce' });
        const tab = await context.newPage();
        for (const page of PAGES.filter((p) => p.route.startsWith('product'))) {
            const slug = path.basename(path.dirname(page.file));
            await tab.goto(server.url + page.file, { waitUntil: 'load' });
            await tab.click('[data-act="pview"][data-val="bag"]');
            await tab.waitForSelector('.b3-wrap .b3');
            // Use the WebGL bag when the build machine can render it (software WebGL in CI).
            await tab.waitForSelector('.b3-gl.ready', { timeout: 10000 }).catch(() => console.log('  (no WebGL here: poster uses the CSS bag)'));
            // Wait for the bag's photo and the fonts, so the frame is complete.
            await tab.evaluate(async () => {
                await document.fonts.ready;
                await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            });
            await tab.evaluate(stagePoster);
            await tab.waitForTimeout(600);
            const file = path.join(outDir, slug + '.jpg');
            await tab.screenshot({ path: file, type: 'jpeg', quality: 84 });
            written.push(path.relative(dist, file));
            console.log(`  poster img/share/${slug}.jpg`);
        }
    } finally {
        await browser.close();
        await server.close();
    }
    return written;
}
