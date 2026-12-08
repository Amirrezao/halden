/**
 * Keeps the bag between visits and across tabs.
 *
 * The bag lives in localStorage, so it survives a reload, a closed tab and a restart, and
 * is shared by every tab of the site. When another tab changes it, the browser fires a
 * `storage` event here (never in the tab that wrote), and this tab redraws with the new bag.
 * A bag left alone for 30 days is dropped, so nobody comes back to a stale order.
 *
 * Saved lines are checked on the way in: unknown coffees, odd sizes and silly quantities
 * are left out, so a hand-edited or old-format entry can never break the page.
 */
import { COFFEES } from './catalogue.ts';
import { CART_KEY } from './storage-keys.ts';
import { afterPaint } from './schedule.ts';
import { state } from './state.ts';
import type { State } from './types.ts';

type Line = State['cart'][number];
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const SIZES = new Set(['250', '1000', '600']);
let lastSaved = '[]';

const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.slice(0, max) : '');

function clean(raw: unknown): Line[] {
    if (!Array.isArray(raw)) return [];
    const lines: Line[] = [];
    for (const item of raw.slice(0, 40)) {
        if (!item || typeof item !== 'object') continue;
        const line = item as Record<string, unknown>;
        const id = line.id;
        if (typeof id !== 'string' || !(id === 'flight' || id in COFFEES)) continue;
        const size = String(line.size);
        if (!SIZES.has(size)) continue;
        const qty = Math.round(Number(line.qty));
        if (!(qty >= 1 && qty <= 12)) continue;
        const giftIn = line.gift as Record<string, unknown> | null | undefined;
        const gift = giftIn && typeof giftIn === 'object' ? { to: text(giftIn.to, 40), from: text(giftIn.from, 40), msg: text(giftIn.msg, 160) } : null;
        const grind = text(line.grind, 40);
        const sub = line.sub === true;
        const key = text(line.key, 300) || id + '|' + size + '|' + grind + '|' + (sub ? 's' : 'o');
        if (lines.some((other) => other.key === key)) continue;
        lines.push({ key, id: id as Line['id'], size, grind, sub, qty, gift });
    }
    return lines;
}

function read(): Line[] {
    try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY) || 'null') as { at?: number; lines?: unknown } | null;
        if (!saved || typeof saved.at !== 'number' || Date.now() - saved.at > MAX_AGE) return [];
        return clean(saved.lines);
    }
    catch {
        return [];
    }
}

/** Put the saved bag into the state. Called once at start-up, before the first render. */
export function restoreBag(): void {
    state.cart = read();
    lastSaved = JSON.stringify(state.cart);
}

/**
 * Save the bag if it changed since the last save. Called after every render, which is
 * when any change to the bag becomes visible; the write waits until that frame is painted.
 */
export function saveBag(): void {
    const now = JSON.stringify(state.cart);
    if (now === lastSaved) return;
    lastSaved = now;
    afterPaint(() => {
        try {
            if (state.cart.length) localStorage.setItem(CART_KEY, JSON.stringify({ at: Date.now(), lines: state.cart }));
            else localStorage.removeItem(CART_KEY);
        }
        catch {
            // Storage full or blocked: the bag still works for this visit.
        }
    });
}

/** Follow changes made in other tabs. */
export function watchBag(onChange: () => void): void {
    window.addEventListener('storage', (event) => {
        if (event.key !== CART_KEY && event.key !== null) return;
        state.cart = read();
        lastSaved = JSON.stringify(state.cart);
        onChange();
    });
}
