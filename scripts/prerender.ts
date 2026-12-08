/**
 * Prerender: open every page in headless Chromium with ?prerender=1, let the app render,
 * then write the finished markup and the page's meta tags into the HTML template.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { PAGES, BASE_PATH, type PageSpec } from './pages.ts';
import { POSTER_SIZE } from './posters.ts';
import { serve } from './serve.ts';
import type { BuiltAssets } from './build.ts';

/**
 * The largest-paint image. A coffee photo (a "-1080" file) is preloaded at the size the
 * stylesheet will pick: 640 px on phones up to 2x screens, 1080 px elsewhere, so a phone on
 * a slow link does not wait for pixels it cannot show.
 */
function preloadTags(root: string, image?: string): string {
  if (!image) return '';
  const tag = (file: string, media?: string) => `<link rel="preload" as="image" type="image/avif" href="${root}${file}" fetchpriority="high"${media ? ` media="${media}"` : ''}>`;
  if (!/-1080\.avif$/.test(image)) return tag(image);
  const phone = '(max-width: 480px) and (max-resolution: 2dppx)';
  return tag(image.replace('-1080.', '-640.'), phone) + '\n' + tag(image, `not all and ${phone}`);
}

/** Shape of window.__haldenMeta, published by the app after every render. */
interface PageMeta { title: string; desc: string; url: string; image: string; imageAlt?: string; robots: string; ld: string }

const DEFAULT_OG_IMAGE = 'img/halden-og-1200x628.jpg';
const OG_IMAGE_DETAILS =
  '<meta property="og:image:width" content="1200">\n' +
  '<meta property="og:image:height" content="628">\n' +
  '<meta property="og:image:alt" content="Halden Coffee Roasters website shown on a laptop and a phone">\n';

const escapeAttr = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Template value missing: ${key}`);
    return values[key];
  });
}

/**
 * Chrome origin-trial token for WebMCP, from the WEBMCP_TRIAL_TOKEN environment variable
 * (a repository variable in GitHub Actions). Without one, no tag is written and the agent
 * tools stay off in browsers that only have the trial.
 */
function originTrial(): string {
  const token = (process.env.WEBMCP_TRIAL_TOKEN ?? '').trim();
  return token ? `<meta http-equiv="origin-trial" content="${escapeAttr(token)}">\n` : '';
}

function pageHtml(template: string, page: PageSpec, assets: BuiltAssets, meta: PageMeta | null, app: string): string {
  return fill(template, {
    title: escapeAttr(meta?.title ?? ''),
    description: escapeAttr(meta?.desc ?? ''),
    image: escapeAttr(meta?.image ?? ''),
    imageDetails: meta && meta.image.endsWith(DEFAULT_OG_IMAGE) ? OG_IMAGE_DETAILS
      : meta?.imageAlt ? `<meta property="og:image:width" content="${POSTER_SIZE.width}">\n<meta property="og:image:height" content="${POSTER_SIZE.height}">\n<meta property="og:image:alt" content="${escapeAttr(meta.imageAlt)}">\n` : '',
    url: escapeAttr(meta?.url ?? ''),
    robots: meta?.robots ?? 'index, follow',
    root: page.root,
    route: page.route,
    ld: (meta?.ld ?? '{}').replace(/</g, '\\u003c'),
    preload: preloadTags(page.root, page.preload),
    modulepreload: (assets.preloads[page.module] ?? []).map(file => `<link rel="modulepreload" href="${page.root}assets/${file}" fetchpriority="low">`).join('\n'),
    css: assets.css,
    trial: originTrial(),
    boot: assets.boot,
    js: assets.js,
    app,
  });
}

export async function prerender({ dist, template, assets }: { dist: string; template: string; assets: BuiltAssets }): Promise<void> {
  // 1. shells: the template with an empty #app, so the app boots with the right root and route
  for (const page of PAGES) {
    const file = path.join(dist, page.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, pageHtml(template, page, assets, null, ''));
  }
  // 2. render each shell and write the result
  const server = await serve(dist, BASE_PATH);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
    const tab = await context.newPage();
    const errors: string[] = [];
    tab.on('pageerror', error => errors.push(error.message));
    for (const page of PAGES) {
      await tab.goto(`${server.url}${page.file}?prerender=1`, { waitUntil: 'load' });
      await tab.waitForFunction(() => Boolean((window as unknown as { __haldenMeta?: unknown }).__haldenMeta));
      const result = await tab.evaluate(() => ({
        app: document.getElementById('app')?.innerHTML ?? '',
        meta: (window as unknown as { __haldenMeta: PageMeta }).__haldenMeta,
      }));
      if (errors.length) throw new Error(`Errors while prerendering ${page.file}: ${errors.join('; ')}`);
      fs.writeFileSync(path.join(dist, page.file), pageHtml(template, page, assets, result.meta, result.app));
      console.log(`  prerendered ${page.file}`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
