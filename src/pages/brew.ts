/** Brew guide: recipe calculator and step-by-step timer. */
import { BREW_METHODS, brewSteps } from '../core/catalogue.ts';
import { amountLimits, brewMaths, clamp, gramsText, parseAmount, RATIO_RANGE, ratioText, STRENGTH_WORD, type BrewBasis, type BrewResult } from '../core/brew-maths.ts';
import { onFieldChange, onFieldInput, registerActions } from '../core/events.ts';
import { clock } from '../core/format.ts';
import { ACCENT, INK, MUTED, PAPER, setState, state } from '../core/state.ts';
import { brewTimer, onTimerTick, resetTimer, stopTimer, toggleTimer } from '../core/timer.ts';
import { sound, soundOn, soundSupported, toggleSound } from '../core/sound.ts';
import { BUZZ, buzz, canVibrate, stopBuzz, toggleVibrate, vibrateOn } from '../core/haptics.ts';
import type { BrewStep, Route } from '../core/types.ts';
import { chips } from '../core/ui.ts';
import { grindTexture } from '../core/grind.ts';
import { dialInMarkup, grindFor } from './dial-in.ts';

// ---------------------------------------------------------------------------
// Brew guide page
// ---------------------------------------------------------------------------
export function brewPage() {
    const method = BREW_METHODS[state.method];
    const brew = currentBrew();
    const water = brew.water;
    const dose = brew.dose;
    brewTimer.target = method.target;
    const isDone = state.elapsed >= method.target;
    const hasStarted = state.elapsed > 0 || state.running;
    const steps = brewSteps(state.method, water, dose);
    let current = -1;
    if (hasStarted && !isDone) {
        for (let i = 0;i < steps.length;i++) {
            if (state.elapsed >= steps[i][0]) {
                current = i;
            }
        }
    }
    const stepList = steps.map((step: BrewStep, index: number) => {
        const isCurrent = index === current;
        const isPast = isDone || hasStarted && index < current;
        const background = isCurrent ? INK : "transparent";
        const colour = isCurrent ? PAPER : isPast ? MUTED : INK;
        return '<li style="display:flex;align-items:baseline;gap:16px;padding:12px 14px;border-radius:14px;background:' + background + ";color:" + colour + ';transition:background .3s,color .3s"><span class="mono" style="letter-spacing:0;font-size:13px;font-variant-numeric:tabular-nums;flex:none;width:3em">' + clock(step[0]) + '</span><span style="font-weight:600;font-size:16px;line-height:1.3">' + step[1] + "</span></li>";
    }).join("") + '<li style="display:flex;align-items:baseline;gap:16px;padding:12px 14px;border-radius:14px;background:' + (isDone ? INK : "transparent") + ";color:" + (isDone ? PAPER : INK) + '"><span class="mono" style="letter-spacing:0;font-size:13px;font-variant-numeric:tabular-nums;flex:none;width:3em">' + clock(method.target) + '</span><span style="font-weight:600;font-size:16px;line-height:1.3">Done. Pour and enjoy.</span></li>';
    const methodOptions = Object.keys(BREW_METHODS).map((id) => {
        return { id: id, label: BREW_METHODS[id].label, on: state.method === id };
    });
    const status = isDone ? "done" : state.running ? "brewing" : state.elapsed > 0 ? "paused" : "ready";
    const buttonLabel = state.running ? "Pause" : isDone ? "Again" : state.elapsed > 0 ? "Resume" : "Start";
    return '<main style="padding:16px clamp(10px,3vw,32px) clamp(56px,7vw,104px)"><div class="dark abrew" data-key="brew-panel" style="max-width:1320px;margin:0 auto;border-radius:36px;padding:clamp(32px,6vw,80px) clamp(22px,5vw,72px);display:flex;flex-wrap:wrap;align-items:flex-start;gap:44px 64px"><div style="flex:1 1 380px;min-width:0;display:flex;flex-direction:column;gap:26px"><p class="mono muted" style="margin:0">Brew guide</p><h1 class="h1" style="font-size:clamp(48px,6.4vw,96px)">Your recipe, <span class="serif">to the gram.</span></h1><p style="margin:0;max-width:30em;font-size:18px;color:var(--sand-400)">Start from the water you want or the coffee you have, and set how strong you like it. We do the maths, then time each pour with you.</p><div style="display:flex;flex-direction:column;gap:12px"><span class="mono muted">Method</span><div role="group" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(methodOptions, "method") + '</div></div>' + calculatorControls(brew) + '<p class="serif" style="margin:0;max-width:24em;padding-top:22px;border-top:1px solid oklch(95.55% 0.0099 87.47 / .3);font-size:24px;line-height:1.25">' + method.tip + '</p></div><div class="on-paper" style="flex:1.1 1 400px;min-width:0;background:var(--surface-paper);color:var(--ink);border-radius:28px;padding:clamp(18px,3vw,30px);display:flex;flex-direction:column;gap:20px"><div class="mono" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px"><span>Recipe card / ' + method.label + '</span><span id="bw-ratio-card">Ratio 1:' + ratioText(brew.ratio) + '</span></div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px"><div style="background:var(--surface-raised);border-radius:20px;padding:18px 20px;display:flex;flex-direction:column;gap:6px"><span class="mono muted">Coffee</span><span style="font-weight:700;font-size:clamp(56px,7.4vw,104px);line-height:.9;letter-spacing:-.05em;font-variant-numeric:tabular-nums"><span id="bw-dose">' + gramsText(dose) + '</span><span style="font-size:.3em;letter-spacing:0;margin-left:.15em">g</span></span></div><div style="background:var(--surface-raised);border-radius:20px;padding:18px 20px;display:flex;flex-direction:column;gap:6px"><span class="mono muted">Water</span><span style="font-weight:700;font-size:clamp(56px,7.4vw,104px);line-height:.9;letter-spacing:-.05em;font-variant-numeric:tabular-nums"><span id="bw-water">' + water + '</span><span style="font-size:.3em;letter-spacing:0;margin-left:.15em">g</span></span></div><p style="grid-column:1/-1;margin:0;font-size:15px;color:var(--muted)">About <strong id="bw-cup">' + brew.cup + ' g</strong> ends up in the cup. The wet grounds keep the rest.</p><div style="background:var(--surface-raised);border-radius:20px;padding:16px 20px;display:flex;flex-direction:column;gap:4px"><span class="mono muted">Grind</span><span style="font-weight:600"><span id="bw-grind">' + grindFor(state.method) + ' µm</span>, ' + grindTexture(grindFor(state.method)).replace(/^[^,]*, /, '') + '</span></div><div style="background:var(--surface-raised);border-radius:20px;padding:16px 20px;display:flex;flex-direction:column;gap:4px"><span class="mono muted">Water temp</span><span style="font-weight:600">' + method.temp + '</span></div></div><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px"><div style="display:flex;flex-direction:column;gap:4px"><span class="mono muted">Brew timer / ' + status + '</span><span role="timer" style="font-weight:700;font-size:60px;line-height:.9;letter-spacing:-.04em;font-variant-numeric:tabular-nums">' + clock(state.elapsed) + '<span class="muted" style="font-size:.4em;font-weight:600;letter-spacing:0"> / ' + clock(method.target) + '</span></span></div><div style="display:flex;gap:8px"><button type="button" class="btn btn-acc" data-act="timertoggle" style="background:' + ACCENT + ';min-height:48px;min-width:112px;padding:0 24px">' + buttonLabel + '</button><button type="button" class="btn btn-ghost" data-act="timerreset" style="min-height:48px;padding:0 20px;color:var(--ink);border-color:oklch(18.14% 0.0090 59.04 / .3)">Reset</button></div></div>' + cueControls() + '<div aria-hidden="true" style="height:10px;border-radius:10px;background:var(--track-alt);overflow:hidden"><div class="bar-fill" style="height:100%;border-radius:10px;width:' + Math.min(100, state.elapsed / method.target * 100) + '%;background:var(--ink);transition:width 1s linear"></div></div><ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px">' + stepList + "</ol></div></div>" + dialInMarkup() + "</main>";
}

// ---------------------------------------------------------------------------
// Ratio calculator: start from the water or the coffee, set the ratio, read the recipe.
// ---------------------------------------------------------------------------
function ratioFor(methodId: string): number {
    return state.brewRatio[methodId] ?? BREW_METHODS[methodId].ratio;
}

function currentBrew(amount: number = state.brewAmt, ratio: number = ratioFor(state.method)): BrewResult {
    return brewMaths(state.method, state.brewBasis, amount, ratio, BREW_METHODS[state.method].ratio);
}

const CUP_ML = 250;

function calculatorControls(brew: BrewResult): string {
    const id = state.method;
    const basis = state.brewBasis;
    const range = RATIO_RANGE[id];
    const limits = amountLimits(id, basis);
    const amount = basis === 'water' ? brew.water : brew.dose;
    const basisChips = (['water', 'coffee'] as BrewBasis[]).map((b) => '<button type="button" class="chip" aria-pressed="' + (basis === b) + '" data-act="brewbasis" data-val="' + b + '">' + (b === 'water' ? 'The water I want' : 'The coffee I have') + '</button>').join('');
    const maxCups = Math.floor(amountLimits(id, 'water').max / CUP_ML);
    const cupChips = basis === 'water' ? '<div role="group" aria-label="Quick amounts" style="display:flex;flex-wrap:wrap;gap:8px">' + Array.from({ length: maxCups }, (_, i) => i + 1).map((n) => '<button type="button" class="chip" aria-pressed="' + (brew.water === n * CUP_ML) + '" data-act="brewcups" data-val="' + n + '">' + n + (n === 1 ? ' cup' : ' cups') + '</button>').join('') + (maxCups === 1 ? '<span style="align-self:center;font-size:15px;color:var(--sand-400)">AeroPress brews one cup at a time.</span>' : '') + '</div>' : '';
    const label = basis === 'water' ? 'Water, in grams' : 'Coffee, in grams';
    const hint = basis === 'water' ? limits.min + ' to ' + limits.max + ' g. A cup is ' + CUP_ML + ' g.' : limits.min + ' to ' + limits.max + ' g of ground coffee.';
    const valueText = '1 to ' + ratioText(brew.ratio) + ', ' + STRENGTH_WORD[brew.strength].toLowerCase();
    return '<div style="display:flex;flex-direction:column;gap:12px"><span class="mono muted" id="bw-basis-label">Start from</span><div role="group" aria-labelledby="bw-basis-label" style="display:flex;flex-wrap:wrap;gap:8px">' + basisChips + '</div></div>'
        + '<div class="bw-amount" style="display:flex;flex-direction:column;gap:12px"><label class="mono muted" for="bw-amt">' + label + '</label>'
        + '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px"><button type="button" class="step-btn" data-act="brewstep" data-val="-1" aria-label="Less" ' + (amount <= limits.min ? 'disabled' : '') + '>&minus;</button>'
        + '<span class="bw-field"><input id="bw-amt" class="bw-input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-brewamt="1" value="' + gramsText(amount) + '" aria-describedby="bw-amt-hint"><span aria-hidden="true">g</span></span>'
        + '<button type="button" class="step-btn" data-act="brewstep" data-val="1" aria-label="More" ' + (amount >= limits.max ? 'disabled' : '') + '>+</button></div>'
        + '<span id="bw-amt-hint" style="font-size:14px;color:var(--sand-400)">' + hint + '</span>' + cupChips + '</div>'
        + '<div style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><label class="mono muted" for="bw-ratio">Ratio, coffee to water</label><output id="bw-ratio-out" for="bw-ratio" style="font-weight:700;font-size:28px;letter-spacing:-.03em;font-variant-numeric:tabular-nums">1:' + ratioText(brew.ratio) + '</output></div>'
        + '<input id="bw-ratio" class="bw-range" type="range" min="' + range.min + '" max="' + range.max + '" step="' + range.step + '" value="' + brew.ratio + '" data-brewratio="1" aria-valuetext="' + valueText + '" aria-describedby="bw-strength">'
        + '<div aria-hidden="true" class="mono" style="display:flex;justify-content:space-between;font-size:12px;color:var(--sand-400)"><span>Stronger 1:' + range.min + '</span><span>1:' + range.max + ' Lighter</span></div>'
        + '<span id="bw-strength" style="font-size:15px;color:var(--sand-400)">' + STRENGTH_WORD[brew.strength] + (brew.strength === 'balanced' ? ', 1:' + BREW_METHODS[id].ratio + ' for ' + BREW_METHODS[id].label + '.' : '.') + (id === 'aeropress' && brew.ratio < 10 ? ' At this strength it is a concentrate: top up with hot water to taste.' : '') + '</span></div>';
}

/** While someone types or drags, update the numbers in place instead of redrawing the page. */
function paint(brew: BrewResult): void {
    const set = (id: string, text: string) => {
        const el = document.getElementById(id);
        if (el && el.textContent !== text) el.textContent = text;
    };
    set('bw-dose', gramsText(brew.dose));
    set('bw-water', String(brew.water));
    set('bw-cup', brew.cup + ' g');
    set('bw-ratio-out', '1:' + ratioText(brew.ratio));
    set('bw-ratio-card', 'Ratio 1:' + ratioText(brew.ratio));
    set('bw-strength', STRENGTH_WORD[brew.strength] + (brew.strength === 'balanced' ? ', 1:' + BREW_METHODS[state.method].ratio + ' for ' + BREW_METHODS[state.method].label + '.' : '.'));
    const range = document.getElementById('bw-ratio');
    if (range) range.setAttribute('aria-valuetext', '1 to ' + ratioText(brew.ratio) + ', ' + STRENGTH_WORD[brew.strength].toLowerCase());
}

onFieldInput('data-brewamt', (input) => {
    const typed = parseAmount(input.value);
    if (Number.isFinite(typed)) paint(currentBrew(typed));
});
onFieldChange('data-brewamt', (input) => {
    const limits = amountLimits(state.method, state.brewBasis);
    const typed = parseAmount(input.value);
    setState({ brewAmt: Number.isFinite(typed) ? clamp(typed, limits.min, limits.max) : state.brewAmt });
});
onFieldInput('data-brewratio', (input) => {
    paint(currentBrew(state.brewAmt, parseFloat(input.value)));
});
onFieldChange('data-brewratio', (input) => {
    setState({ brewRatio: { ...state.brewRatio, [state.method]: parseFloat(input.value) } });
});

/** Opt-in timer cues. Both start off; each is a plain toggle button. */
function cueControls(): string {
    const buttons: string[] = [];
    if (soundSupported()) buttons.push('<button type="button" class="chip cue-chip" data-act="cuesound" aria-pressed="' + soundOn() + '"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor"/>' + (soundOn() ? '<path d="M13 7.2a4 4 0 0 1 0 5.6M15.2 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' : '<path d="M13.5 7.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>') + '</svg>Sound</button>');
    if (canVibrate()) buttons.push('<button type="button" class="chip cue-chip" data-act="cuevibrate" aria-pressed="' + vibrateOn() + '"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><rect x="6.5" y="3" width="7" height="14" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 7v6M16.5 7v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Vibrate</button>');
    if (!buttons.length) return '';
    const what = canVibrate() ? 'A soft pour or chime, or a buzz, at each step' : 'A soft pour or chime at each step';
    return '<div class="cue-row"><div role="group" aria-label="Timer cues" style="display:flex;flex-wrap:wrap;gap:8px">' + buttons.join('') + '</div><p class="cue-note">' + what + ', and a longer one when it is done. Off until you turn it on.</p></div>';
}

/** The timer calls this every second; a new step, or the finish, gets a cue. */
onTimerTick((elapsed) => {
    if (elapsed >= brewTimer.target) {
        sound.done();
        buzz(BUZZ.done);
        return;
    }
    const brew = currentBrew();
    const step = brewSteps(state.method, brew.water, brew.dose).find((s) => s[0] === elapsed);
    if (!step) return;
    if (/^(Bloom|Pour)/.test(step[1])) sound.pour();
    else sound.step();
    buzz(BUZZ.step);
});

registerActions({
    cuesound: () => {
        toggleSound();
        setState({});
    },
    cuevibrate: () => {
        toggleVibrate();
        setState({});
    },
    method: ({ val }) => {
        stopTimer();
        const limits = amountLimits(val, state.brewBasis);
        setState({ method: val, elapsed: 0, running: false, brewAmt: clamp(state.brewAmt, limits.min, limits.max) });
    },
    brewbasis: ({ val }) => {
        const basis = val as BrewBasis;
        if (basis === state.brewBasis) return;
        // Keep the same recipe, just seen from the other side.
        const brew = currentBrew();
        setState({ brewBasis: basis, brewAmt: basis === 'water' ? brew.water : brew.dose });
    },
    brewstep: ({ val }) => {
        const limits = amountLimits(state.method, state.brewBasis);
        const brew = currentBrew();
        const now = state.brewBasis === 'water' ? brew.water : brew.dose;
        const next = Math.round(now / limits.step) * limits.step + parseInt(val, 10) * limits.step;
        setState({ brewAmt: clamp(next, limits.min, limits.max) });
    },
    brewcups: ({ val }) => {
        setState({ brewBasis: 'water', brewAmt: parseInt(val, 10) * CUP_ML });
    },
    timertoggle: () => {
        toggleTimer();
    },
    timerreset: () => {
        stopBuzz();
        resetTimer();
    },
});

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { brew: brewPage };
