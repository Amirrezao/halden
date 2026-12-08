/** Start-up: restore the theme, work out the first page, load its code and draw it. */
import './core/actions.ts'; // click handling and the actions shared by every page
import { restoreBag, watchBag } from './core/bag-store.ts';
import { watchPreferences } from './core/preferences.ts';
import { frugal, watchIntent } from './core/prefetch.ts';
import { loadPage, preloadPages, render } from './core/render.ts';
import { guardCheckout, isFileProtocol, isPrerender, replaceUrl, routeFromHash, routeFromLocation } from './core/routing.ts';
import { state } from './core/state.ts';
import { THEME_KEY } from './core/storage-keys.ts';
import type { Route, RouteTarget } from './core/types.ts';

// ---------------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------------
try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark" || savedTheme === "light") {
        state.theme = savedTheme;
    }
    else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        state.theme = "dark";
    }
}
catch {
}
// The bag from an earlier visit, before the route is worked out (a checkout address needs it).
if (!isPrerender) {
    restoreBag();
}
const routeMeta = document.querySelector<HTMLMetaElement>('meta[name="halden-route"]')?.content || "home";
let initialRoute: RouteTarget;
if (/^#\//.test(location.hash)) {
    initialRoute = routeFromHash();
}
else if (isFileProtocol || isPrerender) {
    const routeParts = routeMeta.split(":");
    initialRoute = { route: routeParts[0] as Route, pid: routeParts[1] };
    if (initialRoute.route === "notfound") {
        initialRoute.lost = "/this-page-was-never-brewed/";
    }
}
else {
    initialRoute = routeFromLocation();
}
// A checkout address opened fresh has an empty bag behind it: show the bag instead.
const guardedRoute = guardCheckout(initialRoute);
Object.assign(state, { route: guardedRoute.route, pid: guardedRoute.pid || state.pid, lost: guardedRoute.lost || "" });
if (guardedRoute !== initialRoute) {
    replaceUrl();
}
watchPreferences(render);
if (!isPrerender) {
    watchBag(render);
}
await loadPage(state.route);
render();
// Warm pages on intent, and fetch the rest once the browser is idle, unless the visitor
// is saving data: then each page loads when it is asked for.
if (!isPrerender) {
    watchIntent();
}
if (!isPrerender && !frugal()) {
    if ("requestIdleCallback" in window) {
        requestIdleCallback(preloadPages, { timeout: 4000 });
    }
    else {
        setTimeout(preloadPages, 2000);
    }
}
// Browser agents (WebMCP, in Chrome's origin trial): offer the shop's actions as tools.
// Nobody else downloads the tools file.
if (!isPrerender && ("modelContext" in document || "modelContext" in navigator)) {
    void import("./core/agent-tools.ts").then((tools) => tools.registerAgentTools());
}
