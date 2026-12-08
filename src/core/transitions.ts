/**
 * Page transitions with a direction. Going deeper (shop → coffee → bag) or to a menu item
 * further right slides the new page in from the right; going back, by the Back link or the
 * browser's back button, slides it in from the left. The header stays put.
 *
 * The direction travels as a view transition type ("page-forward" / "page-back"). Browsers
 * that run view transitions without types get the same name on <html data-vt="...">, and
 * the CSS matches either. Without view transitions the page just appears, with its fade-in.
 */
import { isPrerender } from './routing.ts';
import type { Route } from './types.ts';

export type Direction = 'forward' | 'back';

/** Where each page sits: depth in the site, then its place in the menu, left to right. */
const PLACE: Record<Route, [depth: number, order: number]> = {
    home: [0, 0],
    shop: [1, 1],
    product: [2, 1],
    brew: [1, 2],
    about: [1, 3],
    account: [1, 4],
    roast: [1, 5],
    cart: [2, 6],
    checkout: [3, 6],
    confirm: [4, 6],
    notfound: [1, 9],
    growers: [1, 6],
    glossary: [1, 7],
    article: [2, 7],
    making: [1, 8],
};

/** Deeper or further right is forward; shallower or further left is back. */
export function directionBetween(from: Route, to: Route): Direction {
    const [fromDepth, fromOrder] = PLACE[from] ?? [1, 0];
    const [toDepth, toOrder] = PLACE[to] ?? [1, 0];
    if (toDepth !== fromDepth) return toDepth > fromDepth ? 'forward' : 'back';
    return toOrder >= fromOrder ? 'forward' : 'back';
}

let running = false;

/** True while a transition's update is running, so nested callers do not start another. */
export function inTransition(): boolean {
    return running;
}

interface TransitionOptions {
    types: string[];
    update: () => void;
}

function supportsTypes(): boolean {
    return typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype;
}

/**
 * Run a DOM update inside a view transition carrying the given types. Falls back to a
 * plain update when view transitions are missing, during prerender, or when one is
 * already running (its snapshot already covers this change).
 */
export function runTransition({ types, update }: TransitionOptions): ViewTransition | null {
    if (!document.startViewTransition || isPrerender || running) {
        update();
        return null;
    }
    const root = document.documentElement;
    const withTypes = supportsTypes();
    const wrapped = () => {
        running = true;
        try {
            update();
        }
        finally {
            running = false;
        }
    };
    let transition: ViewTransition;
    try {
        transition = withTypes
            ? document.startViewTransition({ update: wrapped, types })
            : document.startViewTransition(wrapped);
    }
    catch {
        wrapped();
        return null;
    }
    if (!withTypes) {
        root.dataset.vt = types.join(' ');
        const clear = () => {
            delete root.dataset.vt;
        };
        transition.finished.then(clear, clear);
    }
    // A skipped or failed transition still applied the update; nothing to report.
    transition.ready.catch(() => {});
    return transition;
}

/** Change page inside a directional transition. */
export function pageTransition(direction: Direction, update: () => void): ViewTransition | null {
    return runTransition({ types: ['page', 'page-' + direction], update });
}
