/**
 * The subscription builder: three short steps (coffee, how you brew, how much), with a
 * running summary and the "bag maths" that suggests how often a bag should arrive.
 */
import { unitPrice } from '../core/cart.ts';
import { COFFEES, COFFEE_IDS } from '../core/catalogue.ts';
import { onFieldChange, onFormSubmit, registerActions } from '../core/events.ts';
import { addDays, money, nextRoastDate, shortDate } from '../core/format.ts';
import { setState, state } from '../core/state.ts';
import type { CoffeeId, Subscription } from '../core/types.ts';

export const FREQS = [1, 2, 4];

/** Ask how people brew, not which grind: everyone can answer the first. */
export const BREWS: { grind: string; label: string; note: string }[] = [
    { grind: 'Whole bean', label: 'I grind at home', note: 'Whole beans keep their flavour longest.' },
    { grind: 'Filter', label: 'Pour-over or filter machine', note: 'Ground medium, like sea salt.' },
    { grind: 'Espresso', label: 'Espresso machine', note: 'Ground fine, like flour.' },
    { grind: 'French press', label: 'French press', note: 'Ground coarse, like breadcrumbs.' },
];

const STEPS = ['Your coffee', 'How you brew', 'How much'];

export function freqText(weeks: number): string {
    return weeks === 1 ? 'every week' : 'every ' + weeks + ' weeks';
}

export function sizeText(size: string): string {
    return size === '1000' ? '1 kg' : '250 g';
}

// ---------------------------------------------------------------------------
// Bag maths
// ---------------------------------------------------------------------------
export interface BagMaths { cupsPerBag: number; days: number; suggested: number; fit: 'right' | 'pile' | 'short'; text: string }

/** How long a bag lasts at this many cups a day, and which delivery gap fits it. */
export function bagMaths(sub: Pick<Subscription, 'size' | 'grind' | 'cups' | 'freq'>): BagMaths {
    const dose = sub.grind === 'Espresso' ? 18 : 15;
    const cupsPerBag = Math.floor(Number(sub.size) / dose);
    const days = Math.round(cupsPerBag / Math.max(1, sub.cups));
    // The longest gap that still lands before the last bag runs dry, give or take two days.
    const fitting = FREQS.filter((w) => w * 7 <= days + 2);
    const suggested = fitting.length ? fitting[fitting.length - 1] : 1;
    const gap = sub.freq * 7;
    let fit: BagMaths['fit'] = 'right';
    let text = 'About right: each bag lasts about ' + days + ' days, and the next one comes after ' + gap + '.';
    if (days > gap + 3) {
        fit = 'pile';
        text = 'Bags would pile up: each lasts about ' + days + ' days, but a new one comes every ' + gap + '.';
    }
    else if (days < gap - 2) {
        fit = 'short';
        text = 'You would run out about ' + (gap - days) + ' days before the next bag arrives.';
    }
    return { cupsPerBag, days, suggested, fit, text };
}

// ---------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------
function draft(): Subscription {
    if (!state.subDraft) state.subDraft = { ...state.sub };
    return state.subDraft;
}

function radio(name: string, value: string, checked: boolean, label: string, extra = ''): string {
    return '<label class="chip tq-opt sb-opt"><input type="radio" name="' + name + '" value="' + value + '" data-sub="' + name + '"' + (checked ? ' checked' : '') + '>' + label + extra + '</label>';
}

function stepCoffee(d: Subscription): string {
    return COFFEE_IDS.map((id) => {
        const c = COFFEES[id];
        return '<label class="swap-btn sb-card"><input type="radio" name="id" value="' + id + '" data-sub="id"' + (d.id === id ? ' checked' : '') + '><span class="art a' + c.art.slice(1) + '" aria-hidden="true" style="display:block;aspect-ratio:4/3;border-radius:14px"></span><span class="sb-card-text"><strong>' + c.name + '</strong><span class="muted">' + c.notes + '</span><span class="muted">' + c.roast + '</span></span></label>';
    }).join('');
}

function stepBrew(d: Subscription): string {
    return BREWS.map((b) => radio('grind', b.grind, d.grind === b.grind, b.label)).join('');
}

function stepAmount(d: Subscription): string {
    const maths = bagMaths(d);
    const cups = [1, 2, 3, 4, 5].map((n) => radio('cups', String(n), d.cups === n, String(n))).join('');
    const sizes = ['250', '1000'].map((s) => radio('size', s, d.size === s, sizeText(s))).join('');
    const freqs = FREQS.map((w) => radio('freq', String(w), d.freq === w, 'Every ' + (w === 1 ? 'week' : w + ' weeks'), w === maths.suggested ? '<span class="sb-tag">Fits you</span>' : '')).join('');
    return '<fieldset class="sb-group"><legend class="mono muted">Cups a day</legend><div class="tq-options">' + cups + '</div></fieldset>'
        + '<fieldset class="sb-group"><legend class="mono muted">Bag size</legend><div class="tq-options">' + sizes + '</div></fieldset>'
        + '<fieldset class="sb-group"><legend class="mono muted">How often</legend><div class="tq-options">' + freqs + '</div></fieldset>'
        + '<p class="sb-maths ' + maths.fit + '" role="status">A ' + sizeText(d.size) + ' bag makes about ' + maths.cupsPerBag + ' cups. ' + maths.text + '</p>';
}

function summary(d: Subscription, starting: boolean): string {
    const c = COFFEES[d.id];
    const price = unitPrice(d.id, d.size, true);
    const maths = bagMaths(d);
    const perCup = price / maths.cupsPerBag;
    const brew = BREWS.find((b) => b.grind === d.grind);
    return '<aside class="sb-summary" aria-labelledby="sb-sum-title"><h3 id="sb-sum-title" class="mono muted" style="margin:0;font-weight:500">Your plan</h3>'
        + '<div class="sb-sum-head"><span class="art a' + c.art.slice(1) + '" aria-hidden="true"></span><span><strong>' + c.name + '</strong><span class="muted">' + sizeText(d.size) + ' · ' + (brew ? brew.label.toLowerCase() : d.grind) + ' · ' + freqText(d.freq) + '</span></span></div>'
        + '<dl class="sb-sum-list"><div><dt>Per delivery</dt><dd>' + money(price) + ' <span class="muted">(15% off)</span></dd></div><div><dt>Per cup</dt><dd>about ' + money(perCup) + '</dd></div><div><dt>First roast</dt><dd>' + shortDate(nextRoastDate()) + ', arrives by ' + shortDate(addDays(nextRoastDate(), 2)) + '</dd></div><div><dt>Delivery</dt><dd>Free</dd></div></dl>'
        + '<p class="sb-terms">Skip, pause or cancel online at any time, in one click. No fees.</p>'
        + '<button type="button" class="btn btn-acc" data-act="subsave">' + (starting ? 'Start subscription, ' + money(price) : 'Save changes') + '</button></aside>';
}

export function planBuilder(): string {
    const d = draft();
    const step = Math.min(state.subStep, STEPS.length - 1);
    const starting = state.sub.cancelled;
    const body = step === 0 ? '<div class="sb-cards">' + stepCoffee(d) + '</div>' : step === 1 ? '<div class="tq-options">' + stepBrew(d) + '</div><p class="muted" style="margin:0">' + (BREWS.find((b) => b.grind === d.grind)?.note ?? '') + ' We grind on roast day.</p>' : stepAmount(d);
    const tabs = '<ol class="sb-steps">' + STEPS.map((label, i) => '<li><button type="button" class="sb-step' + (i === step ? ' on' : '') + '" data-act="substep" data-val="' + i + '"' + (i === step ? ' aria-current="step"' : '') + '><span class="sb-num" aria-hidden="true">' + (i + 1) + '</span>' + label + '</button></li>').join('') + '</ol>';
    const nav = '<div class="tq-nav">' + (step > 0 ? '<button type="button" class="btn btn-ghost" data-act="substep" data-val="' + (step - 1) + '">Back</button>' : '') + (step < STEPS.length - 1 ? '<button type="submit" class="btn btn-ink">Next: ' + STEPS[step + 1].toLowerCase() + '</button>' : '') + '</div>';
    return '<section id="plan" aria-labelledby="plan-title" class="card sb" data-key="plan"><div class="sb-main"><div style="display:flex;flex-direction:column;gap:8px"><h2 id="plan-title" class="h3">' + (starting ? 'Build a new plan' : 'Change your plan') + '</h2><p class="muted" style="margin:0">Three short steps. Nothing changes until you save.</p></div>' + tabs
        + '<form data-form="subplan" class="sb-form" novalidate><fieldset class="tq-step"><legend class="tq-legend"><span class="mono muted">Step ' + (step + 1) + ' of 3</span><span id="sb-q" class="tq-q sb-q" tabindex="-1">' + STEPS[step] + '</span></legend>' + body + '</fieldset>' + nav + '</form></div>' + summary(d, starting) + '</section>';
}

function focusSoon(id: string): void {
    requestAnimationFrame(() => document.getElementById(id)?.focus());
}

onFieldChange('data-sub', (input, key) => {
    const d = draft();
    if (key === 'id') d.id = input.value as CoffeeId;
    if (key === 'grind') d.grind = input.value;
    if (key === 'size') d.size = input.value;
    if (key === 'cups') d.cups = parseInt(input.value, 10);
    if (key === 'freq') d.freq = parseInt(input.value, 10);
    setState({});
});

onFormSubmit('subplan', () => {
    setState({ subStep: Math.min(STEPS.length - 1, state.subStep + 1) });
    focusSoon('sb-q');
});

registerActions({
    substep: ({ val }) => {
        setState({ subStep: parseInt(val, 10) });
        focusSoon('sb-q');
    },
    subsave: () => {
        const d = draft();
        const starting = state.sub.cancelled;
        state.sub = { ...d, paused: false, skip: starting ? false : state.sub.skip, cancelled: false };
        state.subDraft = null;
        setState({ subStep: 0, subMsg: starting ? 'Subscription started. Your first bag is roasted ' + shortDate(nextRoastDate()) + '.' : 'Plan saved: ' + COFFEES[d.id].name + ', ' + sizeText(d.size) + ', ' + freqText(d.freq) + '.' });
        document.getElementById('sub-status')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        focusSoon('sub-status');
    },
});
