/**
 * Batch artwork: every roast batch gets its own picture, generated from its batch code,
 * its tasting notes and its roast. The same batch always draws the same picture, and no
 * two batches draw the same one.
 *
 * How it is made:
 *   - The batch code is hashed (FNV-1a) into a seed for a small random generator
 *     (Mulberry32). Each decision draws from its own keyed stream, so adding a new element
 *     later never changes the ones already there.
 *   - The ground colour comes from the roast colour (Agtron reading: higher is lighter).
 *   - Thin rings, one per minute of roasting, grow outwards like tree rings; the ring at
 *     first crack is drawn in the coffee's colour.
 *   - Each tasting note has a motif and a colour (berries as clusters, citrus as segments,
 *     flowers as petals, sugar as grains, nuts and cocoa as seeds), scattered along a
 *     sunflower spiral.
 */

export interface BatchArtInput {
    code: string;
    name: string;
    notes: string[];
    agtron: number;
    time: number;
    fc: number;
    colour: string;
}

function fnv1a(text: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function mulberry32(seed: number): () => number {
    let a = seed;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** An independent random stream for one decision, keyed by name. */
const stream = (code: string, key: string) => mulberry32(fnv1a(code + ':' + key));

type Motif = 'berry' | 'citrus' | 'apple' | 'petal' | 'grain' | 'seed';

const NOTE_STYLE: Record<string, { motif: Motif; colour: string }> = {
    'Blueberry': { motif: 'berry', colour: 'oklch(42% 0.12 285)' },
    'Blackcurrant': { motif: 'berry', colour: 'oklch(34% 0.11 345)' },
    'Grapefruit': { motif: 'citrus', colour: 'oklch(72% 0.13 30)' },
    'Bergamot': { motif: 'citrus', colour: 'oklch(84% 0.12 100)' },
    'Red apple': { motif: 'apple', colour: 'oklch(56% 0.17 28)' },
    'Jasmine': { motif: 'petal', colour: 'oklch(96% 0.02 95)' },
    'Brown sugar': { motif: 'grain', colour: 'oklch(70% 0.11 70)' },
    'Panela': { motif: 'grain', colour: 'oklch(64% 0.12 60)' },
    'Cacao nib': { motif: 'seed', colour: 'oklch(32% 0.05 40)' },
    'Hazelnut': { motif: 'seed', colour: 'oklch(55% 0.08 60)' },
    'Milk chocolate': { motif: 'seed', colour: 'oklch(46% 0.07 50)' },
    'Dried fig': { motif: 'apple', colour: 'oklch(40% 0.09 355)' },
};

const SIZE = 480;
const C = SIZE / 2;
const f = (n: number) => n.toFixed(1);

function motif(kind: Motif, x: number, y: number, size: number, turn: number, colour: string): string {
    const at = 'transform="translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(turn) + ')"';
    switch (kind) {
        case 'berry':
            return '<g ' + at + ' fill="' + colour + '">' + [[0, 0], [size * 0.9, size * 0.3], [size * 0.25, size * 0.95]].map(([cx, cy]) => '<circle cx="' + f(cx!) + '" cy="' + f(cy!) + '" r="' + f(size * 0.55) + '"/>').join('') + '<circle r="' + f(size * 0.16) + '" cx="' + f(-size * 0.15) + '" cy="' + f(-size * 0.18) + '" fill="white" fill-opacity=".35"/></g>';
        case 'citrus':
            return '<g ' + at + '><circle r="' + f(size) + '" fill="' + colour + '"/>' + Array.from({ length: 6 }, (_, i) => '<line x2="' + f(Math.cos(i * Math.PI / 3) * size * 0.86) + '" y2="' + f(Math.sin(i * Math.PI / 3) * size * 0.86) + '" stroke="white" stroke-opacity=".7" stroke-width="1.4"/>').join('') + '</g>';
        case 'apple':
            return '<g ' + at + '><circle r="' + f(size * 0.85) + '" fill="' + colour + '"/><path d="M0,' + f(-size * 0.75) + 'q' + f(size * 0.5) + ',' + f(-size * 0.5) + ' ' + f(size * 0.8) + ',' + f(-size * 0.35) + 'q' + f(-size * 0.35) + ',' + f(size * 0.4) + ' ' + f(-size * 0.8) + ',' + f(size * 0.35) + 'Z" fill="oklch(62% 0.12 135)"/><circle r="' + f(size * 0.22) + '" cx="' + f(-size * 0.3) + '" cy="' + f(-size * 0.25) + '" fill="white" fill-opacity=".3"/></g>';
        case 'petal':
            return '<g ' + at + ' fill="' + colour + '">' + Array.from({ length: 5 }, (_, i) => '<ellipse rx="' + f(size * 0.36) + '" ry="' + f(size * 0.8) + '" cy="' + f(-size * 0.7) + '" transform="rotate(' + i * 72 + ')"/>').join('') + '<circle r="' + f(size * 0.28) + '" fill="oklch(82% 0.13 90)"/></g>';
        case 'grain':
            return '<rect ' + at + ' x="' + f(-size * 0.45) + '" y="' + f(-size * 0.45) + '" width="' + f(size * 0.9) + '" height="' + f(size * 0.9) + '" rx="' + f(size * 0.15) + '" fill="' + colour + '"/>';
        case 'seed':
        default:
            return '<g ' + at + '><ellipse rx="' + f(size * 0.62) + '" ry="' + f(size * 1.05) + '" fill="' + colour + '" stroke="white" stroke-opacity=".25" stroke-width="1"/><path d="M0,' + f(-size * 0.8) + 'Q' + f(size * 0.25) + ',0 0,' + f(size * 0.8) + '" fill="none" stroke="black" stroke-opacity=".3" stroke-width="1.3"/></g>';
    }
}

export function batchArt(batch: BatchArtInput, titleId: string): string {
    // Ground: lighter for higher Agtron readings (lighter roasts).
    const lightness = 30 + (batch.agtron - 50) * 0.9;
    const ground = 'oklch(' + f(lightness) + '% 0.045 55)';
    const groundDeep = 'oklch(' + f(lightness - 9) + '% 0.04 50)';
    let rings = '';
    const minutes = Math.round(batch.time / 60);
    const outer = 210;
    for (let m = 1; m <= minutes; m++) {
        const r = (m / minutes) * outer;
        rings += '<circle cx="' + C + '" cy="' + C + '" r="' + f(r) + '" fill="none" stroke="white" stroke-opacity=".16" stroke-width="1"/>';
    }
    const crackR = (batch.fc / batch.time) * outer;
    rings += '<circle cx="' + C + '" cy="' + C + '" r="' + f(crackR) + '" fill="none" stroke="' + batch.colour + '" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>';

    // Motifs along a sunflower spiral (golden angle), shared out between the notes.
    const place = stream(batch.code, 'place');
    const pick = stream(batch.code, 'pick');
    const count = 46 + Math.floor(stream(batch.code, 'count')() * 18);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const spin = place() * Math.PI * 2;
    let shapes = '';
    for (let i = 1; i <= count; i++) {
        const radius = Math.sqrt(i / count) * (outer - 26);
        const angle = i * golden + spin;
        const x = C + Math.cos(angle) * radius + (place() - 0.5) * 10;
        const y = C + Math.sin(angle) * radius + (place() - 0.5) * 10;
        const note = batch.notes[Math.floor(pick() * batch.notes.length)]!;
        const style = NOTE_STYLE[note] ?? { motif: 'seed' as Motif, colour: batch.colour };
        const size = 7 + pick() * 8 + (1 - radius / outer) * 5;
        shapes += motif(style.motif, x, y, size, pick() * 360, style.colour);
    }

    const title = 'Artwork for batch ' + batch.code + ', ' + batch.name + ': ' + batch.notes.join(', ').toLowerCase() + ' drawn on ' + minutes + ' rings, one for each minute of the roast, with first crack marked.';
    return '<svg class="batch-art" viewBox="0 0 ' + SIZE + ' ' + SIZE + '" role="img" aria-labelledby="' + titleId + '" xmlns="http://www.w3.org/2000/svg"><title id="' + titleId + '">' + title + '</title>'
        + '<defs><radialGradient id="' + titleId + '-g" cx="50%" cy="45%" r="62%"><stop offset="0" stop-color="' + ground + '"/><stop offset="1" stop-color="' + groundDeep + '"/></radialGradient></defs>'
        + '<rect width="' + SIZE + '" height="' + SIZE + '" rx="28" fill="url(#' + titleId + '-g)"/>' + rings + shapes
        + '<text x="' + C + '" y="' + (SIZE - 18) + '" text-anchor="middle" font-family="DM Mono, monospace" font-size="13" letter-spacing="3" fill="white" fill-opacity=".7">' + batch.code + '</text></svg>';
}
