/** Bag logic: prices, adding and changing lines, the summary and the toast message. */
import { noteAdd } from './for-you.ts';
import { COFFEES, FLIGHT, FLIGHT_PRICE } from './catalogue.ts';
import { escapeHtml, money } from './format.ts';
import { render } from './render.ts';
import { afterPaint } from './schedule.ts';
import { state } from './state.ts';
import type { Coffee, CoffeeId, Flight, SummaryLine } from './types.ts';

let toastTimer: ReturnType<typeof setTimeout> | null = null;

// ---------------------------------------------------------------------------
// Bag (cart) logic
// ---------------------------------------------------------------------------
export function unitPrice(id: string, size: string, isSub: boolean) {
    if (id === "flight") {
        return FLIGHT_PRICE;
    }
    const base = size === "1000" ? COFFEES[id].kilo : COFFEES[id].price;
    return isSub ? Math.round(base * 85) / 100 : base;
}
/** Lines, subtotal and item count for the bag, ready to show. */
export function cartSummary() {
    let subtotal = 0;
    let count = 0;
    let hasSub = false;
    const lines: SummaryLine[] = state.cart.map((line) => {
        const coffee: Coffee | Flight = line.id === "flight" ? FLIGHT : COFFEES[line.id];
        const price = unitPrice(line.id, line.size, line.sub);
        subtotal += price * line.qty;
        count += line.qty;
        if (line.sub) {
            hasSub = true;
        }
        const meta = line.id === "flight" ? "4 \xD7 150 g \xB7 " + line.grind + (line.gift ? " \xB7 Gift for " + escapeHtml(line.gift.to || "someone special") : "") : (line.size === "1000" ? "1 kg" : "250 g") + " \xB7 " + line.grind + " \xB7 " + (line.sub ? "Every 2 weeks" : "One-time");
        return { key: line.key, id: line.id, name: coffee.name, art: coffee.art, qty: line.qty, unit: money(price), total: money(price * line.qty), meta: meta, note: line.gift && line.gift.msg ? escapeHtml(line.gift.msg) : "" };
    });
    return { lines: lines, subtotalN: subtotal, count: count, hasSub: hasSub };
}
/** Add a line (or more of one). Pass draw = false when the caller renders straight after anyway. */
export function addToCart(id: CoffeeId, size: string, grind: string, isSub: boolean, qty: number, draw = true) {
    // The note for the picks is saved after the bag has been drawn.
    afterPaint(() => noteAdd(id));
    const key = id + "|" + size + "|" + grind + "|" + (isSub ? "s" : "o");
    const existing = state.cart.filter((line) => line.key === key)[0];
    if (existing) {
        existing.qty = Math.min(12, existing.qty + qty);
    }
    else {
        state.cart.push({ key: key, id: id, size: size, grind: grind, sub: isSub, qty: qty });
    }
    showToast(COFFEES[id].name + " is in your bag");
    if (draw) render();
}
export function addFlightToCart() {
    const gift = state.fGift ? { to: state.fTo.trim(), from: state.fFrom.trim(), msg: state.fMsg.trim() } : null;
    const key = "flight|" + state.fGrind + "|" + (gift ? "g:" + gift.to + "|" + gift.from + "|" + gift.msg : "o");
    const existing = state.cart.filter((line) => line.key === key)[0];
    if (existing) {
        existing.qty = Math.min(12, existing.qty + 1);
    }
    else {
        state.cart.push({ key: key, id: "flight", size: "600", grind: state.fGrind, sub: false, qty: 1, gift: gift });
    }
    showToast(gift ? "Gift flight is in your bag" : "The Tasting Flight is in your bag");
    render();
}
export function changeQty(key: string, delta: number) {
    state.cart = state.cart.map((line) => line.key === key ? Object.assign({}, line, { qty: Math.min(12, line.qty + delta) }) : line).filter((line) => line.qty > 0);
    render();
}
function showToast(message: string) {
    if (toastTimer) {
        clearTimeout(toastTimer);
    }
    // The caller draws the page once, with the toast; no second render here.
    state.toast = message;
    toastTimer = setTimeout(() => {
        state.toast = "";
        render();
    }, 3200);
}
