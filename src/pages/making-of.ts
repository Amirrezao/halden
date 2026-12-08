/**
 * "How this site was made": the decisions behind Halden, each with the reason, where to
 * see it on the site, and the numbers measured from the production build.
 */
import { registerLd } from '../core/meta.ts';
import { href, SITE_URL } from '../core/routing.ts';
import type { Route } from '../core/types.ts';

/** Measured from the production build (gzip -9) on 8 December 2026. */
const NUMBERS: [string, string, string][] = [
    ['2.3 KB', 'core JavaScript', 'The code every page needs, compressed. Each page then loads its own 4 to 10 KB.'],
    ['16.5 KB', 'all the CSS', 'One stylesheet in cascade layers, compressed. No CSS framework.'],
    ['0', 'runtime frameworks', 'No React, no Vue. Pages are plain TypeScript templates with a small renderer.'],
    ['16', 'prerendered pages', 'Every address is real HTML before any script runs, so it loads fast and search engines read it.'],
    ['120 ms', 'slowest tap, on a slow phone', 'The worst response to a tap, measured in a test on a phone four times slower than a laptop. Under 200 ms counts as good.'],
    ['~8,500', 'lines of TypeScript', 'Strict mode, no build-time magic: Node runs the scripts directly.'],
];

interface Decision { title: string; why: string; see: [string, Route, string?][] }

const DECISIONS: Decision[] = [
    {
        title: 'No framework, a small renderer instead',
        why: 'Each page is a function that returns HTML as a string. A renderer of under three hundred lines compares it with the page on screen and changes only what differs, so focus, scroll and half-typed text survive every update. Pages load as separate files, only when they are needed.',
        see: [['Watch the brew calculator update as you type', 'brew']],
    },
    {
        title: 'Every page prerendered, then brought to life',
        why: 'At build time a real browser opens each address and saves the finished HTML. Visitors get a complete page at once, the scripts take over without a flash, and the site still makes sense with JavaScript turned off.',
        see: [['Any coffee page loads complete', 'shop']],
    },
    {
        title: 'One batch, one story',
        why: 'The code printed on each bag ties the site together: it opens the roast curve, the batch’s own artwork, its journey and a printable certificate. A detail customers can hold in their hands is a better thread than a slogan.',
        see: [['Look up batch HB-0114', 'roast']],
    },
    {
        title: 'Motion that can be switched off',
        why: 'Page transitions, scroll-driven scenes and 3D all share one set of timings, and one switch, or the system’s reduced motion setting, turns them into still layouts. The 3D scenes only load on fast connections and fall back to a picture.',
        see: [['The scrolling journey on the home page', 'home'], ['The roast in 3D', 'roast']],
    },
    {
        title: 'Accessibility built in, not added on',
        why: 'Real radio buttons and fieldsets for the quizzes, native dialogs that trap focus for free, an error summary that takes focus at checkout, a table behind every chart and a text value on every meter. Keyboard paths were tested alongside the mouse ones.',
        see: [['Try the taste quiz with the keyboard', 'home'], ['Leave a checkout field empty', 'cart']],
    },
    {
        title: 'Privacy kept on the device',
        why: 'Personal picks are off until a visitor turns them on, live only in their browser, show exactly what they remember and forget it all in one click. Sound and vibration are off until asked for. There is no tracking script on the site at all.',
        see: [['Picks for you, on the shop page', 'shop']],
    },
    {
        title: 'Honest about what is made up',
        why: 'Halden is a concept, so the farms, prices paid and reviews are samples, and the footer says so once rather than breaking the story on every page. Search engines are only told what is true and visible: shipping and returns, yes; review stars for sample reviews, no.',
        see: [['What we paid, on any coffee page', 'shop']],
    },
    {
        title: 'Ready for browser agents',
        why: 'Shopping actions are offered as WebMCP tools where the browser supports them: find a coffee, match a taste, add to the bag, look up a batch. They call the same code as the buttons, and paying is never one of them.',
        see: [['The batch form is a tool too', 'roast']],
    },
];

const STACK: [string, string][] = [
    ['Language', 'TypeScript 6, strict'],
    ['Build', 'esbuild with code splitting; prerendering with Playwright'],
    ['3D', 'three.js on WebGPU, loaded only for the 3D scenes'],
    ['Type', 'Bricolage Grotesque, Instrument Serif and DM Mono, self-hosted and subset'],
    ['Colour', 'OKLCH tokens, one palette for light and dark'],
    ['Images', 'AVIF and WebP at two or three widths, JPEG fallback'],
    ['Hosting', 'GitHub Pages, built by GitHub Actions'],
];

/** How a click becomes a page: a small diagram, drawn in SVG. */
function pipeline(): string {
    const steps: [string, string][] = [['Click or address', 'data-act'], ['Router', 'routing.ts'], ['Page module', 'loaded on demand'], ['HTML string', 'template'], ['Renderer', 'changes only what differs'], ['Screen', 'focus kept']];
    const w = 150;
    const gap = 26;
    const boxes = steps.map(([t, s], i) => {
        const x = i * (w + gap);
        return '<g><rect x="' + x + '" y="20" width="' + w + '" height="76" rx="16" fill="var(--card)" stroke="currentColor" stroke-opacity=".25"/><text x="' + (x + w / 2) + '" y="54" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">' + t + '</text><text x="' + (x + w / 2) + '" y="76" text-anchor="middle" font-size="12" fill="currentColor" fill-opacity=".65">' + s + '</text>' + (i < steps.length - 1 ? '<path d="M' + (x + w + 4) + ' 58h' + (gap - 8) + '" stroke="currentColor" stroke-width="2" marker-end="url(#mk-arrow)"/>' : '') + '</g>';
    }).join('');
    const total = steps.length * w + (steps.length - 1) * gap;
    return '<figure class="mk-diagram"><div class="mk-scroll" tabindex="0" role="region" aria-label="Diagram, scrolls sideways"><svg viewBox="-4 0 ' + (total + 8) + ' 116" width="' + (total + 8) + '" role="img" aria-labelledby="mk-diag-t"><title id="mk-diag-t">From a click to the screen: the click or address goes to the router, which loads the page module on demand; the module returns an HTML string, and the renderer changes only what differs on screen, keeping focus.</title><defs><marker id="mk-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>' + boxes + '</svg></div><figcaption>From a click to the screen. Every page works this way.</figcaption></figure>';
}

function seeLink([label, route]: [string, Route, string?]): string {
    return '<a class="mk-see" href="' + href(route) + '" data-act="go" data-val="' + route + '">' + label + '</a>';
}

function makingPage(): string {
    return '<main class="wrap learn mk"><header class="learn-head"><p class="mono muted">Behind the scenes</p><h1 class="h1 learn-h1">How this site <span class="serif">was made.</span></h1><p class="learn-lead">Halden is a concept coffee roaster, designed and built by Amirreza Ashab as a portfolio piece. These are the decisions behind it, why each was made, and where to see it working.</p></header>'
        + '<section aria-labelledby="mk-num-t"><h2 id="mk-num-t" class="sr">In numbers</h2><dl class="mk-numbers">' + NUMBERS.map(([n, label, note]) => '<div><dt>' + label + '</dt><dd><span class="mk-n">' + n + '</span><span class="mk-note">' + note + '</span></dd></div>').join('') + '</dl></section>'
        + pipeline()
        + '<section aria-labelledby="mk-dec-t" class="mk-decisions"><h2 id="mk-dec-t" class="h2">Eight decisions</h2><ol class="mk-list">' + DECISIONS.map((d, i) => '<li class="mk-item"><span class="mk-i" aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</span><div><h3 class="h3">' + d.title + '</h3><p>' + d.why + '</p><p class="mk-links">' + d.see.map(seeLink).join('') + '</p></div></li>').join('') + '</ol></section>'
        + '<section aria-labelledby="mk-stack-t" class="mk-stack"><h2 id="mk-stack-t" class="h2">What it is built with</h2><dl>' + STACK.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') + '</dl><p class="muted" style="margin:0">Photographs were created for this concept; no real people or farms are pictured.</p></section>'
        + '<aside class="learn-next"><h2 class="h3">Start somewhere</h2><a class="learn-next-link" href="' + href('home') + '" data-act="home">The home page</a><a class="learn-next-link" href="' + href('roast') + '" data-act="roast">Find my roast</a><a class="learn-next-link" href="' + href('growers') + '" data-act="go" data-val="growers">The growers</a></aside></main>';
}

registerLd('making', (url) => [
    { "@type": "TechArticle", "@id": url + '#article', mainEntityOfPage: url, headline: 'How this site was made', description: 'The decisions behind the Halden concept site, with the numbers measured from its production build.', author: { "@type": "Person", name: 'Amirreza Ashab' }, datePublished: '2026-12-08', dateModified: '2026-12-08', publisher: { "@id": SITE_URL + "#org" }, inLanguage: 'en-GB', proficiencyLevel: 'Expert' },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: 'Home', item: SITE_URL }, { "@type": "ListItem", position: 2, name: 'How this site was made', item: url }] },
]);

export const pages: Partial<Record<Route, () => string>> = { making: makingPage };
