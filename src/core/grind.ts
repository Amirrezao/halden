/**
 * Grind size data and the particle drawing for the brew guide's grind visualiser.
 *
 * Ranges are in microns (µm). Particles are drawn at true relative scale: a
 * 1,000 µm French press particle is five times wider than a 200 µm espresso one.
 * Real grinds are never one size, so each sample mixes in some fines (dust under
 * 100 µm) and a few boulders, which is why a cup can be sour and bitter at once.
 */

export interface GrindBand { id: string; label: string; min: number; max: number }

/** Working ranges by method. */
export const GRIND_BANDS: GrindBand[] = [
    { id: 'espresso', label: 'Espresso', min: 180, max: 380 },
    { id: 'aeropress', label: 'AeroPress', min: 320, max: 960 },
    { id: 'v60', label: 'V60', min: 400, max: 700 },
    { id: 'chemex', label: 'Chemex', min: 410, max: 930 },
    { id: 'french', label: 'French press', min: 690, max: 1300 },
];

export const GRIND_MIN = 150;
export const GRIND_MAX = 1400;

/** Our recipe's starting point for each brewer. */
export const GRIND_DEFAULT: Record<string, number> = { v60: 600, aeropress: 500, chemex: 800, french: 1000 };

/** What it feels like between your fingers. */
export function grindTexture(um: number): string {
    if (um < 250) return 'Powdery, like icing sugar';
    if (um < 400) return 'Fine, like caster sugar';
    if (um < 600) return 'Medium-fine, like table salt';
    if (um < 850) return 'Medium, like beach sand';
    if (um < 1150) return 'Coarse, like sea salt';
    return 'Very coarse, like rock salt';
}

/**
 * Surface area per gram scales with 1/size for the same shape, so halving the
 * particle size doubles the surface the water can work on.
 */
export function surfaceVs(um: number, referenceUm: number): number {
    return referenceUm / um;
}

export type GrindFit = 'in' | 'fine' | 'coarse';

export function grindFit(method: string, um: number): GrindFit {
    const band = GRIND_BANDS.find((b) => b.id === method);
    if (!band) return 'in';
    if (um < band.min) return 'fine';
    if (um > band.max) return 'coarse';
    return 'in';
}

/** Mulberry32: small, fast and repeatable, so the same setting always draws the same sample. */
function rng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A rough, faceted grain: ground coffee is shards, not marbles. */
function grain(cx: number, cy: number, r: number, rand: () => number): string {
    const sides = 6 + Math.floor(rand() * 3);
    const turn = rand() * Math.PI * 2;
    let d = '';
    for (let i = 0; i < sides; i++) {
        const a = turn + (i / sides) * Math.PI * 2;
        const k = 0.72 + rand() * 0.38;
        d += (i ? 'L' : 'M') + (cx + Math.cos(a) * r * k).toFixed(1) + ' ' + (cy + Math.sin(a) * r * k).toFixed(1);
    }
    return d + 'Z';
}

/** Standard normal from two uniforms (Box-Muller). */
function normal(rand: () => number): number {
    const u = Math.max(1e-9, rand());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

export const FIELD_W = 640;
export const FIELD_H = 200;
/** Pixels per micron in the drawing: 1,300 µm comes out about 70 px across. */
const SCALE = 0.054;

/**
 * Draw a sample of grounds around a median size. Sizes follow a log-normal
 * spread, plus a share of fines. Grains are placed on a jittered grid sized to
 * the median so the tray looks evenly filled at any setting.
 */
export function grindParticles(medianUm: number): string {
    const rand = rng(Math.round(medianUm));
    const cell = Math.max(10, medianUm * SCALE * 1.15);
    const cols = Math.ceil(FIELD_W / cell);
    const rows = Math.ceil(FIELD_H / cell);
    const tones = ['var(--roast-medium)', 'var(--roast-dark)', 'oklch(48% 0.09 52)', 'oklch(56% 0.1 56)'];
    let paths = '';
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const isFine = rand() < 0.18;
            const um = isFine ? 40 + rand() * 60 : medianUm * Math.exp(normal(rand) * 0.28);
            const r = Math.max(1.2, (um * SCALE) / 2);
            const cx = (col + 0.5) * cell + (rand() - 0.5) * cell * 0.5;
            const cy = (row + 0.5) * cell + (rand() - 0.5) * cell * 0.5;
            if (cx < -r || cy < -r || cx > FIELD_W + r || cy > FIELD_H + r) continue;
            paths += '<path d="' + grain(cx, cy, r, rand) + '" fill="' + tones[Math.floor(rand() * tones.length)] + '"/>';
        }
    }
    return paths;
}

/** Where a size sits on the ruler, from 0 to 1. */
export function rulerPos(um: number): number {
    return (um - GRIND_MIN) / (GRIND_MAX - GRIND_MIN);
}
