/**
 * The shop's flavour wheel, after the Coffee Taster's Flavor Wheel: broad families in the
 * inner ring, our coffees' actual tasting notes in the outer ring. Choosing a family or a
 * note filters the shop; choosing it again (or the centre) clears it.
 *
 * Every segment is a focusable button inside the SVG with its pressed state announced;
 * Enter and Space choose it (see the keyboard handler in core/actions.ts).
 */
import { COFFEE_IDS, COFFEES } from '../core/catalogue.ts';
import { state } from '../core/state.ts';

interface Family {
    id: string;
    label: string;
    hue: number;
    chroma: number;
    lightness: number;
    notes: string[];
}

/** Families map to the shop's flavour filter; notes are the ones printed on our bags. */
const FAMILIES: Family[] = [
    { id: 'fruity', label: 'Fruity', hue: 25, chroma: 0.15, lightness: 58, notes: ['Blueberry', 'Blackcurrant', 'Grapefruit', 'Red apple', 'Dried fig'] },
    { id: 'floral', label: 'Floral', hue: 350, chroma: 0.11, lightness: 66, notes: ['Jasmine', 'Bergamot'] },
    { id: 'chocolate', label: 'Nutty|& cocoa', hue: 55, chroma: 0.08, lightness: 45, notes: ['Cacao nib', 'Hazelnut', 'Milk chocolate', 'Brown sugar', 'Panela'] },
];

const SIZE = 420;
const C = SIZE / 2;
const R0 = 62;
const R1 = 128;
const R2 = 204;

function polar(radius: number, angle: number): string {
    const a = (angle - 90) * (Math.PI / 180);
    return (C + radius * Math.cos(a)).toFixed(1) + ',' + (C + radius * Math.sin(a)).toFixed(1);
}

function arc(inner: number, outer: number, from: number, to: number): string {
    const large = to - from > 180 ? 1 : 0;
    return 'M' + polar(outer, from) + 'A' + outer + ',' + outer + ' 0 ' + large + ' 1 ' + polar(outer, to)
        + 'L' + polar(inner, to) + 'A' + inner + ',' + inner + ' 0 ' + large + ' 0 ' + polar(inner, from) + 'Z';
}

function label(text: string, radius: number, from: number, to: number, size: number, flip: boolean): string {
    const middle = (from + to) / 2;
    const [x, y] = polar(radius, middle).split(',');
    // Text runs along the radius, turned so it never reads upside down.
    const rotate = middle - 90 + (flip && middle > 180 ? 180 : 0);
    // Labels may break onto two lines ("Nutty|& cocoa"), centred on the segment.
    const lines = text.split('|');
    const spans = lines.map((line, i) => '<tspan x="' + x + '" dy="' + (i === 0 ? (-(lines.length - 1) * 0.55).toFixed(2) : '1.1') + 'em">' + line + '</tspan>').join('');
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="middle" dominant-baseline="central" transform="rotate(' + (flip ? rotate : 0).toFixed(1) + ' ' + x + ' ' + y + ')">' + spans + '</text>';
}

const count = (note: string) => COFFEE_IDS.filter((id) => COFFEES[id].n.indexOf(note) >= 0).length;

export function flavourWheel(): string {
    const total = FAMILIES.reduce((sum, family) => sum + family.notes.length, 0);
    const step = 360 / total;
    let angle = 0;
    let segments = '';
    for (const family of FAMILIES) {
        const from = angle;
        const to = angle + family.notes.length * step;
        const on = state.fFlav === family.id;
        const fill = 'oklch(' + family.lightness + '% ' + family.chroma + ' ' + family.hue + ')';
        segments += '<g class="fw-seg fw-family" role="button" tabindex="0" data-act="ffl" data-val="' + (on ? 'all' : family.id) + '" aria-pressed="' + on + '" aria-label="' + family.label.replace('|', ' ') + ' coffees"><path d="' + arc(R0, R1, from, to) + '" fill="' + fill + '"/>' + label(family.label, (R0 + R1) / 2 + 6, from, to, 15, false) + '</g>';
        family.notes.forEach((note, index) => {
            const a = from + index * step;
            const noteOn = state.fNote === note;
            const n = count(note);
            segments += '<g class="fw-seg fw-note" role="button" tabindex="0" data-act="fnote" data-val="' + (noteOn ? 'all' : note) + '" aria-pressed="' + noteOn + '" aria-label="' + note + ', ' + n + (n === 1 ? ' coffee' : ' coffees') + '"><path d="' + arc(R1 + 3, R2, a + 0.6, a + step - 0.6) + '" fill="oklch(' + (family.lightness + 18) + '% ' + (family.chroma * 0.75).toFixed(3) + ' ' + family.hue + ')"/>' + label(note, (R1 + R2) / 2 + 2, a, a + step, note.length > 11 ? 10.5 : 12, true) + '</g>';
        });
        angle = to;
    }
    const anyOn = state.fFlav === 'all' && state.fNote === 'all';
    return '<div class="fw" role="group" aria-label="Flavour wheel: filter the coffees by flavour"><svg viewBox="0 0 ' + SIZE + ' ' + SIZE + '" class="fw-svg' + (anyOn ? '' : ' fw-picked') + '">' + segments
        + '<g class="fw-seg fw-centre" role="button" tabindex="0" data-act="fclear" aria-pressed="' + anyOn + '" aria-label="Any flavour"><circle cx="' + C + '" cy="' + C + '" r="' + (R0 - 4) + '" fill="var(--ink)"/><text x="' + C + '" y="' + C + '" font-size="14" text-anchor="middle" dominant-baseline="central" fill="var(--bone)">Any</text></g></svg></div>';
}

/** One line under the wheel saying what is chosen, so the choice also reads as text. */
export function flavourSummary(): string {
    if (state.fNote !== 'all') return 'Showing coffees that taste of ' + state.fNote.toLowerCase() + '.';
    const family = FAMILIES.find((item) => item.id === state.fFlav);
    return family ? 'Showing ' + family.label.replace('|', ' ').toLowerCase() + ' coffees.' : 'Pick a flavour family, or a single note, to narrow the coffees.';
}
