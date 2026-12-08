/** The single app state object and setState(), which redraws after every change. */
import { render } from './render.ts';
import type { State } from './types.ts';

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
export const state: State = { route: "home", pid: "c1", cart: [], filter: "all", sort: "featured", q1: "", q2: "", q3: "", q4: "", qStep: 0, pSize: "250", pGrind: "Whole bean", pSub: false, pQty: 1, method: "v60", brewBasis: "water", brewAmt: 500, brewRatio: {}, grindUm: {}, compass: -1, elapsed: 0, running: false, step: 1, ship: "standard", err: "", f: { email: "", first: "", last: "", address: "", city: "", post: "", country: "United Kingdom", cname: "", cnum: "", cexp: "", cvc: "" }, order: null, toast: "", fGrind: "Whole bean", fGift: false, fTo: "", fFrom: "", fMsg: "", qv: null, qvSize: "250", promo: true, sub: { id: "c1", size: "250", grind: "Whole bean", freq: 2, paused: false, skip: false, cups: 2, cancelled: false }, subDraft: null, subStep: 0, errs: {}, ratings: {}, subMsg: "", fFlav: "all", fNote: "all", fRoast: "all", rvName: "", rvText: "", rvStars: 0, rvMsg: "", rvErr: "", myReviews: {}, batch: "", batchErr: "", batchHit: null, points: 340, redeemed: {}, refCopied: false, theme: "light", lost: "", origin: "c1", pView: "photo", hist: [] };
export const ACCENT = "#D2321C";
export const INK = "#15110E";
export const PAPER = "#F3F0E9";
export const MUTED = "#655B54";
/** Merge a change into the state and draw the page again. */
export function setState(patch: Partial<State>) {
    Object.assign(state, patch);
    render();
}

/** Angle of the 3D bag and whether it still turns on its own. */
export const bagView = { angle: -28, idle: true };
