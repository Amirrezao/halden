/**
 * Warm the next page before the click. Clicks inside the app never load a new document,
 * so what a page change waits for is that page's code chunk and its first photo. Both are
 * fetched as soon as the visitor shows intent:
 *
 *   - a mouse resting on a link or button for 65 ms (moving on cancels it),
 *   - keyboard focus reaching it,
 *   - a finger or button going down on it, which comes 80 to 150 ms before the click.
 *
 * With Data Saver on, or on a 2G connection, only the press warms anything, and photos are
 * left for the page itself to load.
 */
import { chosenOff, saveData } from './preferences.ts';
import { COFFEES } from './catalogue.ts';
import { loadPage } from './render.ts';
import type { CoffeeId, Route } from './types.ts';

/** Actions that change page, and the page each one opens. */
const ACTION_ROUTES: Partial<Record<string, Route>> = {
    home: 'home',
    shop: 'shop',
    brew: 'brew',
    about: 'about',
    account: 'account',
    roast: 'roast',
    cart: 'cart',
    checkout: 'checkout',
    open: 'product',
    flight: 'home',
    match: 'home',
};
/** Actions that show a coffee's photo, on its page or in the quick view. */
const PHOTO_ACTIONS = new Set(['open', 'qv']);
const HOVER_DELAY = 65;

interface NetworkInformation {
    saveData?: boolean;
    effectiveType?: string;
}

/**
 * True when the page should go easy on data: the visitor switched on data saver, the
 * browser sends Save-Data, or the connection is 2G. An explicit "off" wins over the 2G guess.
 */
export function frugal(): boolean {
    if (saveData()) return true;
    if (chosenOff('data')) return false;
    const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
    return !!connection && /(^|-)2g$/.test(connection.effectiveType ?? '');
}

const warmedPhotos = new Set<string>();
let photoShelf: HTMLElement | null = null;

/**
 * Fetch the photo exactly as the page will ask for it: a 1 px element with the same
 * classes makes the browser pick the same format and size from the stylesheet's
 * image-set, so the request is the one the page will reuse from cache.
 */
function warmPhoto(id: string): void {
    const coffee = COFFEES[id as CoffeeId];
    if (!coffee || warmedPhotos.has(coffee.art)) return;
    warmedPhotos.add(coffee.art);
    if (!photoShelf) {
        photoShelf = document.createElement('div');
        photoShelf.setAttribute('aria-hidden', 'true');
        photoShelf.style.cssText = 'position:fixed;left:-10px;top:0;width:1px;height:1px;overflow:hidden;pointer-events:none;contain:strict';
        document.body.appendChild(photoShelf);
    }
    const probe = document.createElement('span');
    probe.className = 'art ' + coffee.art;
    probe.style.cssText = 'display:block;width:1px;height:1px';
    photoShelf.appendChild(probe);
}

function warm(el: Element, press: boolean): void {
    if (!press && frugal()) return;
    const act = el.getAttribute('data-act') ?? '';
    const route = ACTION_ROUTES[act];
    if (route) void loadPage(route);
    if (PHOTO_ACTIONS.has(act) && !frugal()) warmPhoto(el.getAttribute('data-id') ?? '');
}

const target = (event: Event) => (event.target instanceof Element ? event.target.closest('[data-act]') : null);

let hoverTimer: ReturnType<typeof setTimeout> | null = null;
let hovered: Element | null = null;

/** Start listening. Safe to call once, after the first render. */
export function watchIntent(): void {
    document.addEventListener('pointerover', (event) => {
        if (event.pointerType !== 'mouse') return;
        const el = target(event);
        if (!el || el === hovered) return;
        hovered = el;
        if (hoverTimer) clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => warm(el, false), HOVER_DELAY);
    }, { passive: true });
    document.addEventListener('pointerout', (event) => {
        if (!hovered || (event.relatedTarget instanceof Node && hovered.contains(event.relatedTarget))) return;
        hovered = null;
        if (hoverTimer) clearTimeout(hoverTimer);
        hoverTimer = null;
    }, { passive: true });
    document.addEventListener('focusin', (event) => {
        const el = target(event);
        if (el) warm(el, false);
    });
    document.addEventListener('pointerdown', (event) => {
        const el = target(event);
        if (el) warm(el, true);
    }, { passive: true, capture: true });
}
