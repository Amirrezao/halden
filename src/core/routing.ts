/** Page paths, reading the route from the address, and keeping the address bar and history in step. */
import { COFFEE_IDS } from './catalogue.ts';
import { render, restoreScroll } from './render.ts';
import { state } from './state.ts';
import { directionBetween, pageTransition } from './transitions.ts';
import type { CoffeeId, Route, RouteTarget } from './types.ts';

// ---------------------------------------------------------------------------
// Routing and paths
// ---------------------------------------------------------------------------
const query = new URLSearchParams(location.search);
export const isPrerender = query.get("prerender") === "1";
export let root = query.get("root") || document.querySelector<HTMLMetaElement>('meta[name="halden-root"]')?.content || "./";
export const isFileProtocol = location.protocol === "file:" && !isPrerender;
export const SITE_URL = "https://amirrezao.github.io/halden/";
const PRODUCT_SLUGS: Record<CoffeeId, string> = { c1: "guji-natural", c2: "huila-washed", c3: "nyeri-aa", c4: "minas-daybreak" };
const ROUTE_PATHS: Record<string, string> = { home: "", shop: "shop/", brew: "brew-guide/", about: "about/", account: "account/", roast: "find-my-roast/", cart: "bag/", growers: "growers/", glossary: "glossary/", article: "journal/how-to-read-a-coffee-bag/", making: "making-of/" };
/** Path of a page relative to the site root, e.g. "coffee/nyeri-aa/". */
export function routePath(route: string, pid?: CoffeeId) {
    return route === "product" ? "coffee/" + PRODUCT_SLUGS[pid ?? ""] + "/" : route === "notfound" ? "this-page-was-never-brewed/" : ROUTE_PATHS[route] != null ? ROUTE_PATHS[route] : "";
}
/** Each checkout step has its own address, so the browser's Back button returns to the
    previous step instead of leaving checkout. The confirmation replaces the payment step. */
export const CHECKOUT_STEPS: Record<number, string> = { 1: "details", 2: "delivery", 3: "payment" };
const CONFIRM_PATH = "bag/thank-you/";
function statePath(): string {
    if (state.route === "checkout") {
        return "bag/checkout/" + (CHECKOUT_STEPS[state.step] || CHECKOUT_STEPS[1]) + "/";
    }
    return state.route === "confirm" ? CONFIRM_PATH : routePath(state.route, state.pid);
}
export function href(route: string, pid?: CoffeeId) {
    return root + routePath(route, pid) + (isFileProtocol ? "index.html" : "");
}
const basePath = isFileProtocol ? "" : new URL(root, location.href).pathname;
if (!isFileProtocol && !isPrerender) {
    root = basePath;
}
export function routeFromLocation(): RouteTarget {
    const path = location.pathname.slice(basePath.length).replace(/index\.html$/, "");
    if (path === "") {
        return { route: "home" };
    }
    const step = path.match(/^bag\/checkout\/([a-z]+)\/?$/);
    if (step) {
        for (const number in CHECKOUT_STEPS) {
            if (CHECKOUT_STEPS[number] === step[1]) {
                return { route: "checkout", step: Number(number) };
            }
        }
    }
    if (path === CONFIRM_PATH || path + "/" === CONFIRM_PATH) {
        return { route: "confirm" };
    }
    const match = path.match(/^coffee\/([a-z-]+)\/?$/);
    if (match) {
        for (const id in PRODUCT_SLUGS) {
            if (PRODUCT_SLUGS[id] === match[1]) {
                return { route: "product", pid: id };
            }
        }
    }
    for (const route in ROUTE_PATHS) {
        if (ROUTE_PATHS[route] && (path === ROUTE_PATHS[route] || path + "/" === ROUTE_PATHS[route])) {
            return { route: route as Route };
        }
    }
    return { route: "notfound", lost: "/" + path };
}

// ---------------------------------------------------------------------------
// Browser history
// ---------------------------------------------------------------------------
const HASH_ROUTES: string[] = ["home", "shop", "brew", "about", "account", "cart", "roast", "growers", "glossary", "article", "making"];
export function routeFromHash(): RouteTarget {
    const hash = location.hash || "";
    if (!/^#\//.test(hash)) {
        const parts = (document.querySelector<HTMLMetaElement>('meta[name="halden-route"]')?.content || "home").split(":");
        return { route: parts[0] as Route, pid: parts[1] };
    }
    const segments = hash.slice(2).split("/");
    const route = segments[0] || "home";
    return route === "product" && COFFEE_IDS.indexOf(segments[1]) >= 0 ? { route: "product", pid: segments[1] } : route === "checkout" || route === "confirm" ? { route: "cart" } : HASH_ROUTES.indexOf(route) >= 0 ? { route: route as Route } : { route: "notfound", lost: hash };
}
function hashForState() {
    return "#/" + (state.route === "notfound" ? (state.lost || "#/lost").slice(2) : state.route + (state.route === "product" ? "/" + state.pid : ""));
}
/** Keep the address bar in step with the page being shown. */
/** Position of the current entry in this visit's history, kept in history.state as "i",
    so the back and forward buttons can be told apart. */
let historyIndex = typeof history.state?.i === "number" ? history.state.i : 0;
export function syncUrl() {
    if (isPrerender) {
        return;
    }
    const inCheckout = state.route === "checkout" || state.route === "confirm";
    if (isFileProtocol) {
        // Opened from disk, pages live in the hash; checkout keeps the bag's address there.
        const hash = hashForState();
        if (!inCheckout && location.hash !== hash) {
            try {
                history.pushState({ i: ++historyIndex }, "", hash);
            }
            catch {
            }
        }
        return;
    }
    const path = basePath + statePath();
    if (state.route === "notfound" || location.pathname + location.hash === path) {
        return;
    }
    try {
        if (state.route === "confirm") {
            // The order is placed: the payment step is replaced, so Back cannot return to it.
            history.replaceState({ y: 0, i: historyIndex }, "", path);
        }
        else {
            history.replaceState(Object.assign({}, history.state, { y: window.lastY || 0, i: historyIndex }), "");
            history.pushState({ y: 0, i: ++historyIndex }, "", path);
        }
    }
    catch {
    }
}
/** Correct the address bar without adding a history entry (a guard changed the page). */
export function replaceUrl() {
    if (isPrerender || isFileProtocol) {
        return;
    }
    try {
        history.replaceState(Object.assign({}, history.state, { i: historyIndex }), "", basePath + statePath());
    }
    catch {
    }
}
/**
 * Checkout only makes sense with something in the bag. Arriving at a checkout address with
 * an empty bag (after a reload, or Back after paying) shows the order just placed, or the
 * bag; a later step without the details filled in falls back to the details step.
 */
export function guardCheckout(target: RouteTarget): RouteTarget {
    if (target.route !== "checkout" && target.route !== "confirm") {
        return target;
    }
    if (!state.cart.length) {
        return state.order ? { route: "confirm" } : { route: "cart" };
    }
    if (target.route === "confirm") {
        return { route: "checkout", step: 1 };
    }
    const form = state.f;
    const detailsDone = form.email.indexOf("@") > 0 && !!(form.first && form.last && form.address && form.city && form.post);
    return detailsDone ? target : { route: "checkout", step: 1 };
}
if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
}
document.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
        window.kbNav = true;
    }
});
document.addEventListener("pointerdown", () => {
    window.kbNav = false;
});
window.addEventListener("scroll", () => {
    window.lastY = window.scrollY;
}, { passive: true });
window.addEventListener("popstate", (event) => {
    const y = event.state && typeof event.state.y == "number" ? event.state.y : 0;
    const hash = location.hash || "";
    if (!(hash && !/^#\//.test(hash))) {
        const asked = /^#\//.test(hash) || isFileProtocol ? routeFromHash() : routeFromLocation();
        const target = guardCheckout(asked);
        const fromPid = state.route === "product" ? state.pid : null;
        const last = state.hist[state.hist.length - 1];
        if (last && last.route === target.route) {
            state.hist.pop();
        }
        const from = state.route;
        const fromStep = state.step;
        const changesPage = from !== target.route || target.route === "product" && (target.pid || state.pid) !== state.pid || target.route === "checkout" && (target.step ?? 1) !== fromStep;
        // The entry's index says which way the visitor went; without one, assume back.
        const index = event.state && typeof event.state.i == "number" ? event.state.i : null;
        const direction = index == null ? "back" : index < historyIndex ? "back" : index > historyIndex ? "forward" : directionBetween(from, target.route);
        if (index != null) {
            historyIndex = index;
        }
        Object.assign(state, { route: target.route, pid: target.pid || state.pid, lost: target.lost || "", qv: null, subMsg: "" });
        if (target.route === "checkout") {
            Object.assign(state, { step: target.step ?? 1, err: "" });
        }
        const draw = () => {
            document.body.style.overflow = "";
            render();
            if (target !== asked) {
                replaceUrl();
            }
            window.scrollTo(0, y);
            if (y || fromPid) {
                restoreScroll(y, target.route === "product" ? null : fromPid);
            }
        };
        if (changesPage) {
            pageTransition(direction, draw);
        }
        else {
            draw();
        }
    }
});
