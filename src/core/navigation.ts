/** Moving between pages, and the dot that flies into the bag when something is added. */
import { reducedMotion } from './preferences.ts';
import { render, restoreScroll } from './render.ts';
import { syncUrl } from './routing.ts';
import { ACCENT, state } from './state.ts';
import { directionBetween, inTransition, pageTransition } from './transitions.ts';
import type { NavigateOptions, Route } from './types.ts';

// ---------------------------------------------------------------------------
// Motion and navigation
// ---------------------------------------------------------------------------
export function flyToBag(source: { getBoundingClientRect(): DOMRect }) {
    if (!(reducedMotion() || !source || !source.getBoundingClientRect || !document.body)) {
        const target = document.getElementById("bagcount") || document.getElementById("bagbtn");
        if (target) {
            const from = source.getBoundingClientRect();
            const to = target.getBoundingClientRect();
            const startX = from.left + from.width / 2 - 9;
            const startY = from.top + from.height / 2 - 9;
            const endX = to.left + to.width / 2 - 9;
            const endY = to.top + to.height / 2 - 9;
            const lift = Math.min(160, Math.max(60, Math.abs(endY - startY) * 0.35));
            const dot = document.createElement("span");
            dot.className = "flydot";
            dot.style.background = ACCENT;
            document.body.appendChild(dot);
            const flight = dot.animate([{ transform: "translate(" + startX + "px," + startY + "px) scale(1)", opacity: 1 }, { transform: "translate(" + (startX + endX) / 2 + "px," + (Math.min(startY, endY) - lift) + "px) scale(1.15)", opacity: 1, offset: 0.45 }, { transform: "translate(" + endX + "px," + endY + "px) scale(.45)", opacity: 0.7 }], { duration: 650, easing: "cubic-bezier(.45,0,.55,1)" });
            flight.onfinish = () => {
                dot.remove();
                const count = document.getElementById("bagcount");
                if (count) {
                    count.classList.remove("bump");
                    void count.offsetWidth; // restart the CSS animation
                    count.classList.add("bump");
                }
            };
        }
    }
}
/** Go to another page of the app, remembering where we came from for the Back link. */
export function navigate(route: Route, options?: NavigateOptions) {
    const patch = Object.assign({}, options || {});
    const isBack = !!patch.__back;
    delete patch.__back;
    const pid = patch.pid || state.pid;
    const from = state.route;
    const changesPage = from !== route || route === "product" && pid !== state.pid;
    // Checkout steps are pages to the browser (each has an address) but not to the Back link.
    const changesStep = from === "checkout" && route === "checkout" && patch.step != null && patch.step !== state.step;
    const direction = isBack ? "back" : changesStep ? (patch.step! < state.step ? "back" : "forward") : directionBetween(from, route);
    if (!isBack && changesPage) {
        state.hist.push({ route: state.route, pid: state.pid, y: window.scrollY, to: route === "product" ? pid : null });
        if (state.hist.length > 30) {
            state.hist.shift();
        }
    }
    const restoreY = isBack ? patch.__y : null;
    const returnTo = isBack ? patch.__to : null;
    delete patch.__y;
    delete patch.__to;
    Object.assign(state, { route: route, err: "", errs: {}, qv: null, subMsg: "", lost: "", refCopied: false }, patch);
    // State changes now; the page itself is redrawn inside the transition, once the browser
    // has a picture of the old page to slide away.
    const draw = () => {
        document.body.style.overflow = "";
        render();
        syncUrl();
        window.scrollTo(0, restoreY || 0);
        const main = document.getElementById("main");
        if (main) {
            // The fade-in is the fallback for browsers without view transitions.
            if (!reducedMotion() && restoreY == null && !inTransition()) {
                main.classList.add("enter");
            }
            main.focus({ preventScroll: true });
        }
        if (restoreY != null) {
            restoreScroll(restoreY, returnTo ?? null);
        }
    };
    if (changesPage || changesStep) {
        pageTransition(direction, draw);
    }
    else {
        draw();
    }
}
