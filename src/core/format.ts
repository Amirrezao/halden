/** Formatting helpers: escaping, money, timer clock and roast-day dates. */
import { DAY_NAMES, MONTH_NAMES } from './catalogue.ts';

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
export function escapeHtml(value: unknown) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
export function money(amount: number) {
    return "$" + (Math.round(amount * 100) % 100 === 0 ? Math.round(amount) : amount.toFixed(2));
}
export function clock(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------
export function nextRoastDate() {
    const today = /* @__PURE__ */ new Date();
    for (let offset = 0;offset < 7;offset++) {
        const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
        if (day.getDay() === 2 || day.getDay() === 5) {
            return day;
        }
    }
    return today;
}
export function addDays(date: Date, days: number) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
export function shortDate(date: Date) {
    return DAY_NAMES[date.getDay()].slice(0, 3) + " " + date.getDate() + " " + MONTH_NAMES[date.getMonth()].slice(0, 3);
}
