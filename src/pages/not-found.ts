/** The 404 page. */
import type { Route } from '../core/types.ts';
import { escapeHtml } from '../core/format.ts';
import { state } from '../core/state.ts';

// ---------------------------------------------------------------------------
// 404 page
// ---------------------------------------------------------------------------
export function notFoundPage() {
    return '<main class="wrap" style="padding-top:clamp(40px,6vw,96px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;align-items:flex-start;gap:24px"><p class="mono muted" style="margin:0">Error 404 \xB7 ' + escapeHtml(state.lost || "unknown page") + '</p><div aria-hidden="true" style="display:flex;align-items:center;font-weight:800;font-size:clamp(120px,26vw,340px);letter-spacing:-.07em;line-height:.8">4<svg viewBox="0 0 200 200" style="width:.78em;height:.78em;margin:0 .02em" class="cup404"><circle cx="100" cy="100" r="86" fill="none" stroke="currentColor" stroke-width="16"/><circle cx="100" cy="100" r="62" fill="#5A2E17"/><circle cx="100" cy="100" r="62" fill="url(#crema)"/><defs><radialGradient id="crema" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#C98B4E" stop-opacity=".9"/><stop offset="1" stop-color="#5A2E17" stop-opacity="0"/></radialGradient></defs><ellipse class="steam" cx="84" cy="88" rx="14" ry="6" fill="#F3F0E9" fill-opacity=".35"/></svg>4</div><h1 class="h1" style="font-size:clamp(44px,6vw,88px)">This page has <span class="serif">gone cold.</span></h1><p style="margin:0;max-width:32em;font-size:18px">The link may be old, or the page was never brewed. Here is a fresh start.</p><div style="display:flex;flex-wrap:wrap;gap:12px"><button type="button" class="btn btn-ink" data-act="home">Back to home</button><button type="button" class="btn btn-ghost" data-act="shop">Shop the coffees</button><button type="button" class="btn btn-ghost" data-act="match">Take the quiz</button></div></main>';
}

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { notfound: notFoundPage };
