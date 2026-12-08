/**
 * The WebGL bag, as the product page sees it: a small controller with no three.js in it.
 *
 * The CSS bag is the first paint: it draws instantly, works without WebGL and is what
 * keyboard and screen-reader users interact with. The WebGL scene (bag-scene.ts, with
 * three.js) loads only when the 3D view is open and its box is within 300 px of the
 * screen, on devices with WebGL 2 and without Data Saver. When its first frame is
 * drawn, it fades in over the CSS bag and follows the same angle.
 */
import { COFFEES } from '../core/catalogue.ts';
import { frugal } from '../core/prefetch.ts';
import { reducedMotion } from '../core/preferences.ts';
import { render } from '../core/render.ts';
import { isPrerender, root } from '../core/routing.ts';
import type { CoffeeId } from '../core/types.ts';
import { COFFEE_COLOURS } from '../core/ui.ts';
import type { BagScene, BagSpec } from './bag-scene.ts';

const PHOTOS: Record<string, string> = { a1: 'cherries-branch', a2: 'latte-cup-wood', a3: 'beans-scatter', a4: 'espresso-sunset' };

let scene: BagScene | null = null;
let loading: Promise<BagScene | null> | null = null;
let watcher: IntersectionObserver | null = null;
let pending: { angle: number; idle: boolean } = { angle: -28, idle: true };

function canUseWebGL(): boolean {
    if (isPrerender || frugal()) return false;
    try {
        return !!document.createElement('canvas').getContext('webgl2');
    }
    catch {
        return false;
    }
}

function specFor(id: CoffeeId, size: string): BagSpec {
    const coffee = COFFEES[id];
    return {
        id,
        name: coffee.name,
        no: coffee.no,
        notes: coffee.notes,
        origin: coffee.origin,
        process: coffee.process,
        meta: coffee.alt + ' / ' + size,
        colour: COFFEE_COLOURS[id].c,
        deep: COFFEE_COLOURS[id].deep,
        photo: root + 'img/' + PHOTOS[coffee.art] + '-640.webp',
    };
}

function load(): Promise<BagScene | null> {
    loading ??= import('./bag-scene.ts')
        .then(({ createBagScene }) => (scene = createBagScene()))
        .catch(() => null);
    return loading;
}

/**
 * Called after every render of the product page. Attaches the WebGL bag to the 3D view's
 * host element once it is near the screen, and detaches it when the view goes away.
 */
export function syncBag3d(id: CoffeeId, size: string, angle: number, idle: boolean): void {
    pending = { angle, idle: idle && !reducedMotion() };
    const host = document.querySelector<HTMLElement>('.b3-gl');
    if (!host) {
        watcher?.disconnect();
        watcher = null;
        scene?.detach();
        return;
    }
    if (!canUseWebGL()) return;
    if (scene?.isAttachedTo(host)) {
        scene.update(specFor(id, size));
        return;
    }
    watcher?.disconnect();
    watcher = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher?.disconnect();
        watcher = null;
        void load().then((ready) => {
            if (ready && host.isConnected) {
                ready.attach(host, specFor(id, size), pending.angle, pending.idle);
            }
        });
    }, { rootMargin: '300px' });
    watcher.observe(host);
}

/** Turn the WebGL bag with the CSS one (drag, arrow keys). */
export function turnBag3d(angle: number, animate: boolean): void {
    pending = { angle, idle: false };
    scene?.setAngle(angle, animate);
}

/** Warm the scene's code before the 3D view opens (hover or focus on its button). */
export function warmBag3d(): void {
    if (canUseWebGL()) void load();
}

// ---------------------------------------------------------------------------
// AR: offered only where the browser can place objects on real surfaces
// (Chrome on ARCore phones, Android XR and Quest browsers).
// ---------------------------------------------------------------------------
let arReady = false;
if (!isPrerender && navigator.xr) {
    navigator.xr.isSessionSupported('immersive-ar').then((supported) => {
        arReady = supported && canUseWebGL();
        if (arReady) render();
    }, () => {});
}

/** Whether to show the "View on your table" button. */
export function arAvailable(): boolean {
    return arReady;
}

/** Open the AR view; the scene loads first if the 3D view has not drawn it yet. */
export function startBagAR(): void {
    void load().then((ready) => ready?.startAR());
}
