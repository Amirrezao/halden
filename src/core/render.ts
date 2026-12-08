/** Rendering: loads each page module on first use and morphs the DOM to the new HTML. */
import { COFFEES } from './catalogue.ts';
import { applyMeta } from './meta.ts';
import { saveBag } from './bag-store.ts';
import { CHECKOUT_STEPS, href, isPrerender, root } from './routing.ts';
import { state } from './state.ts';
import type { CoffeeId, HistoryEntry, Route } from './types.ts';
import { applyTheme, promoBar, quickView, siteFooter, siteHeader, toastBar } from './ui.ts';

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
let lastRenderKey: string | null = null;
/** Update one DOM node in place to match a freshly rendered one. */
function morphNode(currentNode: Node, incomingNode: Node) {
    const current = currentNode as HTMLInputElement;
    const incoming = incomingNode as HTMLInputElement;
    if (current.nodeType !== incoming.nodeType || current.nodeName !== incoming.nodeName) {
        current.parentNode!.replaceChild(incoming, current);
        return;
    }
    if (current.nodeType === 3 || current.nodeType === 8) {
        if (current.nodeValue !== incoming.nodeValue) {
            current.nodeValue = incoming.nodeValue;
        }
        return;
    }
    if (current.nodeType === 1) {
        // An element marked data-own belongs to a script (the WebGL bag's host): leave its
        // attributes and children alone.
        if ((current as Element).hasAttribute("data-own")) {
            // ...unless the new markup has something else in its place.
            if (!(incoming as Element).hasAttribute("data-own")) {
                current.parentNode!.replaceChild(incoming, current);
            }
            return;
        }
        let i;
        let attr;
        for (i = current.attributes.length - 1;i >= 0;i--) {
            attr = current.attributes[i].name;
            // An open dialog was opened by script (showModal); the markup never carries `open`.
            if (attr === "open" && current.nodeName === "DIALOG") {
                continue;
            }
            if (!incoming.hasAttribute(attr)) {
                current.removeAttribute(attr);
            }
        }
        for (i = 0;i < incoming.attributes.length;i++) {
            attr = incoming.attributes[i];
            if (current.getAttribute(attr.name) !== attr.value) {
                current.setAttribute(attr.name, attr.value);
            }
        }
        const tag = current.nodeName;
        if (tag === "INPUT") {
            if (current.value !== incoming.value && document.activeElement !== current) {
                current.value = incoming.value;
            }
            if (current.checked !== incoming.checked) {
                current.checked = incoming.checked;
            }
            return;
        }
        if (tag === "TEXTAREA") {
            if (current.value !== incoming.value && document.activeElement !== current) {
                current.value = incoming.value;
            }
            return;
        }
        if (tag === "SELECT") {
            morphChildren(current, incoming);
            current.value = incoming.value;
            return;
        }
        morphChildren(current, incoming);
    }
}
/**
 * Morph a node's children into the incoming ones. Children with a data-key (shop cards,
 * bag lines) are matched by key and moved, not rewritten in place, so a filtered or
 * re-sorted card keeps its element: its focus, its images, and its identity in a view
 * transition. Other children are matched by position.
 */
function morphChildren(parent: Node, source: Node) {
    const incoming = Array.prototype.slice.call(source.childNodes) as Node[];
    const keyOf = (node: Node | null | undefined) => node && node.nodeType === 1 ? (node as Element).getAttribute("data-key") : null;
    const keyed = new Map<string, Node>();
    if (incoming.some((node) => keyOf(node))) {
        parent.childNodes.forEach((node) => {
            const key = keyOf(node);
            if (key) {
                keyed.set(key, node);
            }
        });
    }
    let i;
    for (i = 0;i < incoming.length;i++) {
        const key = keyOf(incoming[i]);
        const match = key ? keyed.get(key) : undefined;
        const here = parent.childNodes[i];
        if (match) {
            keyed.delete(key!);
            if (here !== match) {
                parent.insertBefore(match, here || null);
            }
            morphNode(match, incoming[i]);
        }
        else if (!key && here && !keyOf(here)) {
            morphNode(here, incoming[i]);
        }
        else {
            // A new keyed child, or a slot whose node belongs to a key: insert, leftovers
            // are pushed to the end and removed below.
            parent.insertBefore(incoming[i], here || null);
        }
    }
    while (parent.childNodes.length > incoming.length) {
        parent.removeChild(parent.lastChild!);
    }
}
/**
 * The app is drawn as a few regions in a fixed order (skip link, promo, header, page,
 * footer, toast, quick view). A region whose HTML is the same as last time is left alone:
 * not parsed, not compared. Most clicks change only the page region, so the header and
 * footer cost nothing on a re-render.
 */
let regionCache: { html: string; count: number }[] | null = null;

function parse(html: string): Node[] {
    const scratch = document.createElement("div");
    scratch.innerHTML = html;
    return Array.prototype.slice.call(scratch.childNodes) as Node[];
}

/** Put new page HTML into #app: replace it on a page change, morph it otherwise. */
function mount(regions: string[]) {
    const app = document.getElementById("app")!;
    const key = state.route + ":" + (state.route === "product" ? state.pid : "");
    // The first render adopts the prerendered markup instead of replacing it, so the page
    // does not repaint (and its largest paint does not move) when the script starts.
    if (lastRenderKey === null && app.firstChild && !isPrerender) {
        lastRenderKey = key;
    }
    if (key !== lastRenderKey || !app.firstChild || isPrerender) {
        const fresh = document.createDocumentFragment();
        const counts = regions.map((html) => {
            const nodes = parse(html);
            nodes.forEach((node) => fresh.appendChild(node));
            return nodes.length;
        });
        app.replaceChildren(fresh);
        lastRenderKey = key;
        regionCache = regions.map((html, i) => ({ html, count: counts[i] }));
    }
    else if (!regionCache || regionCache.length !== regions.length) {
        // First morph (over the prerendered page): compare everything, then remember where
        // each region's nodes are.
        const scratch = document.createElement("div");
        const counts = regions.map((html) => {
            const nodes = parse(html);
            nodes.forEach((node) => scratch.appendChild(node));
            return nodes.length;
        });
        morphChildren(app, scratch);
        regionCache = regions.map((html, i) => ({ html, count: counts[i] }));
    }
    else {
        let at = 0;
        regions.forEach((html, i) => {
            const cached = regionCache![i];
            if (cached.html === html) {
                at += cached.count;
                return;
            }
            const incoming = parse(html);
            const current = Array.prototype.slice.call(app.childNodes, at, at + cached.count) as Node[];
            if (incoming.length === current.length) {
                incoming.forEach((node, j) => morphNode(current[j], node));
            }
            else {
                const after = app.childNodes[at + cached.count] || null;
                current.forEach((node) => app.removeChild(node));
                incoming.forEach((node) => app.insertBefore(node, after));
            }
            regionCache![i] = { html, count: incoming.length };
            at += incoming.length;
        });
    }
    observeBag();
    saveBag();
    for (const callback of renderedCallbacks) {
        callback();
    }
}
const renderedCallbacks: (() => void)[] = [];
/** Run a callback after every render, once the new markup is in the page. */
export function onRendered(callback: () => void): void {
    renderedCallbacks.push(callback);
}
let bagObserver: IntersectionObserver | null = null;
function observeBag() {
    if ("IntersectionObserver" in window) {
        const wobble = document.querySelector<HTMLElement>(".b3-wob");
        if (bagObserver) {
            bagObserver.disconnect();
        }
        if (wobble) {
            bagObserver = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    entry.target.classList.toggle("paused", !entry.isIntersecting);
                });
            });
            bagObserver.observe(wobble);
        }
    }
}
export function restoreScroll(y: number, id?: CoffeeId | null) {
    requestAnimationFrame(() => {
        window.scrollTo(0, y);
        if (!!id) {
            const link = document.querySelector<HTMLElement>('[data-act="open"][data-id="' + id + '"]');
            if (link) {
                const card = (link.closest("article") || link) as HTMLElement;
                const rect = card.getBoundingClientRect();
                if (rect.bottom < 0 || rect.top > window.innerHeight) {
                    card.scrollIntoView({ block: "center" });
                }
                card.classList.remove("came-back");
                void card.offsetWidth; // restart the CSS animation
                card.classList.add("came-back");
                if (window.kbNav) {
                    try {
                        link.focus({ preventScroll: true });
                    }
                    catch {
                    }
                }
                setTimeout(() => {
                    card.classList.remove("came-back");
                }, 1600);
            }
        }
    });
}
const ROUTE_LABELS: Record<string, string> = { home: "Home", shop: "Shop", brew: "Brew guide", about: "About", account: "Subscription", roast: "Find my roast", cart: "Bag", checkout: "Checkout" };
export function backTarget(): HistoryEntry {
    const hist = state.hist;
    let target: HistoryEntry = hist.length ? hist[hist.length - 1] : { route: state.route === "product" ? "shop" : state.route === "checkout" ? "cart" : "home", pid: state.pid };
    if (target.route === "confirm" || target.route === "notfound") {
        target = { route: "home", pid: state.pid };
    }
    return target;
}
const BACK_ICON = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>';
function backBar() {
    if (state.route === "home" || state.route === "confirm") {
        return "";
    }
    if (state.route === "checkout" && state.step > 1) {
        // Inside checkout, Back goes to the previous step, like the browser's Back button.
        const stepLabel = ["Details", "Delivery"][state.step - 2];
        return '<div class="wrap backbar"><a class="backlink" href="' + root + 'bag/checkout/' + CHECKOUT_STEPS[state.step - 1] + '/" data-act="back" aria-label="Back to ' + stepLabel + '">' + BACK_ICON + 'Back</a></div>';
    }
    const target = backTarget();
    const label = target.route === "product" ? COFFEES[target.pid].name : ROUTE_LABELS[target.route] || "Home";
    return '<div class="wrap backbar"><a class="backlink" href="' + href(target.route, target.pid) + '" data-act="back" aria-label="Back to ' + label + '">' + BACK_ICON + 'Back</a></div>';
}
/** Draw the whole app for the current state. */
type PageRenderer = () => string;
interface PageModule { pages: Partial<Record<Route, PageRenderer>> }

/** Each page's code is its own chunk, fetched the first time that page is shown. */
const PAGE_MODULES: Record<Route, () => Promise<PageModule>> = {
    home: () => import("../pages/home.ts"),
    shop: () => import("../pages/shop.ts"),
    product: () => import("../pages/product.ts"),
    brew: () => import("../pages/brew.ts"),
    about: () => import("../pages/about.ts"),
    account: () => import("../pages/account.ts"),
    roast: () => import("../pages/roast.ts"),
    cart: () => import("../pages/bag.ts"),
    checkout: () => import("../pages/bag.ts"),
    confirm: () => import("../pages/bag.ts"),
    notfound: () => import("../pages/not-found.ts"),
    growers: () => import("../pages/learn.ts"),
    glossary: () => import("../pages/learn.ts"),
    article: () => import("../pages/learn.ts"),
    making: () => import("../pages/making-of.ts"),
};
const renderers: Partial<Record<Route, PageRenderer>> = {};

/** Load the code for a page, once, so render() can draw it. */
export async function loadPage(route: Route): Promise<void> {
    if (!renderers[route]) {
        Object.assign(renderers, (await PAGE_MODULES[route]()).pages);
    }
}

/** Fetch the remaining pages in the background so later navigation never waits. */
export function preloadPages(): void {
    for (const route of Object.keys(PAGE_MODULES) as Route[]) {
        void loadPage(route);
    }
}

/** Draw the whole app for the current state. */
export function render(): void {
    applyTheme();
    applyMeta();
    const page = renderers[state.route];
    if (!page) {
        void loadPage(state.route).then(render);
        return;
    }
    mount(['<a class="skip" href="#main">Skip to content</a>', promoBar(), siteHeader(), '<div id="main" tabindex="-1">' + backBar() + page() + "</div>", siteFooter(), toastBar(), quickView()]);
}
