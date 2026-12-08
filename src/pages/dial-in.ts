/**
 * Dial it in: the grind visualiser and the extraction compass on the brew guide.
 *
 * The grind tray draws a sample of grounds at true relative scale for the size
 * you pick, shows where each brewer works best and how much surface the water
 * gets. The compass turns a taste ("sour and weak") into the one or two changes
 * to make next, and can apply them to the recipe above.
 */
import { BREW_METHODS } from '../core/catalogue.ts';
import { clamp, RATIO_RANGE, ratioText } from '../core/brew-maths.ts';
import { onFieldChange, onFieldInput, registerActions } from '../core/events.ts';
import { sound, soundSupported } from '../core/sound.ts';
import { FIELD_H, FIELD_W, GRIND_BANDS, GRIND_DEFAULT, GRIND_MAX, GRIND_MIN, grindFit, grindParticles, grindTexture, rulerPos, surfaceVs } from '../core/grind.ts';
import { setState, state } from '../core/state.ts';

export function grindFor(method: string): number {
    return state.grindUm[method] ?? GRIND_DEFAULT[method] ?? 600;
}

const pct = (v: number) => (v * 100).toFixed(2) + '%';

function fitText(method: string, um: number): string {
    const label = BREW_METHODS[method].label;
    const fit = grindFit(method, um);
    if (fit === 'fine') return 'Finer than a ' + label + ' likes. Expect a slow brew and a bitter, drying finish.';
    if (fit === 'coarse') return 'Coarser than a ' + label + ' likes. Expect a fast brew and a sour, thin cup.';
    return 'Inside the ' + label + ' range. Fine-tune by taste with the compass.';
}

function surfaceText(um: number): string {
    const ref = GRIND_DEFAULT.french;
    const times = surfaceVs(um, ref);
    if (Math.abs(times - 1) < 0.08) return 'About the same surface as a French press grind.';
    return (times > 1 ? times.toFixed(1) + '× the surface' : Math.round(times * 100) + '% of the surface') + ' of a French press grind, so it extracts ' + (times > 1 ? 'faster' : 'slower') + '.';
}

function grindCard(method: string): string {
    const um = grindFor(method);
    const bands = GRIND_BANDS.map((band, i) => {
        const on = band.id === method;
        return '<div class="gr-band' + (on ? ' on' : '') + '" style="left:' + pct(rulerPos(band.min)) + ';width:' + pct(rulerPos(band.max) - rulerPos(band.min)) + ';top:' + (i * 30) + 'px"><span class="gr-band-label">' + band.label + ' <span class="gr-band-um">' + band.min + '–' + band.max + '</span></span></div>';
    }).join('');
    return '<div class="dial-card"><div class="dial-head"><p class="mono muted" style="margin:0">Grind size</p><h2 class="h2" style="font-size:clamp(32px,3.6vw,48px)">See the <span class="serif">grind.</span></h2></div>'
        + '<figure style="margin:0;display:flex;flex-direction:column;gap:10px"><div class="gr-tray"><svg viewBox="0 0 ' + FIELD_W + ' ' + FIELD_H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-labelledby="gr-cap" focusable="false"><g id="gr-field">' + grindParticles(um) + '</g></svg></div>'
        + '<figcaption id="gr-cap" class="sr">A sample of coffee ground to about ' + um + ' microns, drawn to scale, with some fine dust mixed in.</figcaption></figure>'
        + '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><label class="mono muted" for="gr-um">Grind, in microns</label><output id="gr-out" for="gr-um" class="dial-big">' + um + '<span> µm</span></output></div>'
        + '<input id="gr-um" class="gr-range" type="range" min="' + GRIND_MIN + '" max="' + GRIND_MAX + '" step="10" value="' + um + '" data-grind="1" aria-valuetext="' + um + ' microns, ' + grindTexture(um).toLowerCase() + '" aria-describedby="gr-fit">'
        + '<div class="gr-ruler" aria-hidden="true"><div class="gr-marker" id="gr-marker" style="left:' + pct(rulerPos(um)) + '"></div>' + bands + '</div></div>'
        + '<dl class="dial-facts"><div><dt class="mono muted">Feels like</dt><dd id="gr-texture">' + grindTexture(um) + '</dd></div><div><dt class="mono muted">Surface</dt><dd id="gr-surface">' + surfaceText(um) + '</dd></div><div><dt class="mono muted">For your ' + BREW_METHODS[method].label + '</dt><dd id="gr-fit">' + fitText(method, um) + '</dd></div></dl>'
        + (soundSupported() ? '<button type="button" class="chip cue-chip" data-act="heargrind" style="align-self:flex-start"><svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18"><path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor"/><path d="M13 7.2a4 4 0 0 1 0 5.6M15.2 5a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>Hear this grind</button>' : '')
        + '<p class="muted" style="margin:0;font-size:14px">Finer grounds give the water more surface, so flavour comes out faster: first the bright acids, then the sugars, and last the bitter, woody notes. The dust and the odd boulder in every grind are why a cup can taste sour and bitter at once.</p></div>';
}

// ---------------------------------------------------------------------------
// Extraction compass: rows go strong to weak, columns go sour to bitter.
// ---------------------------------------------------------------------------
interface CompassCell { name: string; advice: string; grind: number; ratio: number }
const COMPASS: CompassCell[] = [
    { name: 'Strong and sour', advice: 'Grind finer and add a little more water.', grind: -100, ratio: 1 },
    { name: 'Strong', advice: 'Keep the grind and add more water for the same coffee.', grind: 0, ratio: 1 },
    { name: 'Strong and bitter', advice: 'Grind coarser and add more water.', grind: 100, ratio: 1 },
    { name: 'Sour', advice: 'Grind finer. Smaller grounds give up their sweetness sooner.', grind: -100, ratio: 0 },
    { name: 'Balanced', advice: 'That is the sweet spot. Keep this recipe.', grind: 0, ratio: 0 },
    { name: 'Bitter', advice: 'Grind coarser so the water stops before the woody notes.', grind: 100, ratio: 0 },
    { name: 'Weak and sour', advice: 'Grind finer and use more coffee.', grind: -100, ratio: -1 },
    { name: 'Weak', advice: 'Keep the grind and use more coffee for the same water.', grind: 0, ratio: -1 },
    { name: 'Weak and bitter', advice: 'Grind coarser and use more coffee.', grind: 100, ratio: -1 },
];

function changeSummary(method: string, cell: CompassCell): string {
    const parts: string[] = [];
    const range = RATIO_RANGE[method];
    const ratioNow = state.brewRatio[method] ?? BREW_METHODS[method].ratio;
    if (cell.grind) parts.push(grindFor(method) + ' → ' + clamp(grindFor(method) + cell.grind, GRIND_MIN, GRIND_MAX) + ' µm');
    if (cell.ratio) parts.push('1:' + ratioText(ratioNow) + ' → 1:' + ratioText(clamp(ratioNow + cell.ratio, range.min, range.max)));
    return parts.join(', ');
}

/** The confirmation after applying advice, kept only for the brewer it was applied to. */
let compassNote = '';
let compassNoteMethod = '';

function compassCard(method: string): string {
    const pick = state.compass;
    const cells = COMPASS.map((cell, i) => {
        const on = i === pick;
        const tab = on || (pick < 0 && i === 4) ? 0 : -1;
        return '<button type="button" role="radio" class="cp-cell' + (i === 4 ? ' mid' : '') + '" aria-checked="' + on + '" tabindex="' + tab + '" data-act="compass" data-val="' + i + '"><span>' + cell.name + '</span></button>';
    }).join('');
    const cell = pick >= 0 ? COMPASS[pick] : null;
    const change = cell ? changeSummary(method, cell) : '';
    const advice = cell
        ? '<p class="serif" style="margin:0;font-size:26px;line-height:1.2">' + cell.advice + '</p>' + (change ? '<p class="mono" style="margin:0">' + change + '</p><button type="button" class="btn btn-ink" data-act="compassapply" style="align-self:flex-start;min-height:48px;padding:0 22px">Apply to my recipe</button>' : '')
        : '<p class="muted" style="margin:0;font-size:16px">Brew the recipe above, take a sip, then pick the square that matches. Change one thing at a time.</p>';
    return '<div class="dial-card"><div class="dial-head"><p class="mono muted" style="margin:0">Extraction compass</p><h2 class="h2" style="font-size:clamp(32px,3.6vw,48px)" id="cp-title">How did it <span class="serif">taste?</span></h2></div>'
        + '<div class="cp-wrap"><span class="cp-axis cp-top" aria-hidden="true">Strong</span><span class="cp-axis cp-bottom" aria-hidden="true">Weak</span><span class="cp-axis cp-left" aria-hidden="true">Sour</span><span class="cp-axis cp-right" aria-hidden="true">Bitter</span>'
        + '<div class="cp-grid" role="radiogroup" aria-labelledby="cp-title" aria-describedby="cp-help" data-compass="1">' + cells + '</div></div>'
        + '<p id="cp-help" class="sr">Use the arrow keys to move across the grid: left for more sour, right for more bitter, up for stronger, down for weaker.</p>'
        + '<div class="cp-advice" aria-live="polite">' + advice + (compassNote && compassNoteMethod === method ? '<p class="cp-note">' + compassNote + '</p>' : '') + '</div></div>';
}

export function dialInMarkup(): string {
    const method = state.method;
    return '<section class="dial" data-key="dial-in" aria-label="Dial it in">' + grindCard(method) + compassCard(method) + '</section>';
}

// ---------------------------------------------------------------------------
// Live updates while dragging, and the actions.
// ---------------------------------------------------------------------------
function paintGrind(um: number): void {
    const method = state.method;
    const field = document.getElementById('gr-field');
    if (field) field.innerHTML = grindParticles(um);
    const set = (id: string, html: string) => {
        const el = document.getElementById(id);
        if (el && el.innerHTML !== html) el.innerHTML = html;
    };
    set('gr-out', um + '<span> µm</span>');
    set('gr-texture', grindTexture(um));
    set('gr-surface', surfaceText(um));
    set('gr-fit', fitText(method, um));
    set('gr-cap', 'A sample of coffee ground to about ' + um + ' microns, drawn to scale, with some fine dust mixed in.');
    const marker = document.getElementById('gr-marker');
    if (marker) marker.style.left = pct(rulerPos(um));
    const range = document.getElementById('gr-um');
    if (range) range.setAttribute('aria-valuetext', um + ' microns, ' + grindTexture(um).toLowerCase());
}

let paintQueued = 0;
onFieldInput('data-grind', (input) => {
    // One redraw per frame, however fast the thumb moves.
    const um = parseInt(input.value, 10);
    cancelAnimationFrame(paintQueued);
    paintQueued = requestAnimationFrame(() => paintGrind(um));
});
onFieldChange('data-grind', (input) => {
    compassNote = '';
    sound.grind(parseInt(input.value, 10));
    setState({ grindUm: { ...state.grindUm, [state.method]: parseInt(input.value, 10) } });
});

function focusCompass(index: number): void {
    requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('[data-act="compass"][data-val="' + index + '"]');
        el?.focus();
    });
}

registerActions({
    heargrind: () => {
        // A sound the visitor asked for, so it plays even with timer sounds off.
        const range = document.getElementById('gr-um') as HTMLInputElement | null;
        sound.grind(range ? parseInt(range.value, 10) : grindFor(state.method), true);
    },
    compass: ({ val }) => {
        const index = parseInt(val, 10);
        compassNote = '';
        setState({ compass: index });
        focusCompass(index);
    },
    compassapply: () => {
        const method = state.method;
        const cell = COMPASS[state.compass];
        if (!cell) return;
        const range = RATIO_RANGE[method];
        const ratio = clamp((state.brewRatio[method] ?? BREW_METHODS[method].ratio) + cell.ratio, range.min, range.max);
        const um = clamp(grindFor(method) + cell.grind, GRIND_MIN, GRIND_MAX);
        compassNoteMethod = method;
        compassNote = 'Done. Your recipe is now 1:' + ratioText(ratio) + ' at ' + um + ' µm. Brew it again and see.';
        setState({ brewRatio: { ...state.brewRatio, [method]: ratio }, grindUm: { ...state.grindUm, [method]: um }, compass: -1 });
    },
});

/** Arrow keys move across the grid like a map: left and right for sour and bitter, up and down for strength. */
document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (!target.closest || !target.closest('[data-compass]') || target.getAttribute('role') !== 'radio') return;
    const index = parseInt(target.getAttribute('data-val') || '4', 10);
    let row = Math.floor(index / 3);
    let col = index % 3;
    if (event.key === 'ArrowLeft') col = Math.max(0, col - 1);
    else if (event.key === 'ArrowRight') col = Math.min(2, col + 1);
    else if (event.key === 'ArrowUp') row = Math.max(0, row - 1);
    else if (event.key === 'ArrowDown') row = Math.min(2, row + 1);
    else if (event.key === 'Home') { row = 0; col = 0; }
    else if (event.key === 'End') { row = 2; col = 2; }
    else return;
    event.preventDefault();
    const next = row * 3 + col;
    if (next === index && state.compass === index) return;
    compassNote = '';
    setState({ compass: next });
    focusCompass(next);
});
