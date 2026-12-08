/**
 * Brew ratio maths for the brew guide.
 *
 * Ratios are by weight: 1:16 means 16 g of water for every gram of coffee.
 * The calculator works both ways, from the water you want to brew or from
 * the coffee you have, and estimates how much ends up in the cup once the
 * wet grounds have kept their share.
 */

export type BrewBasis = 'water' | 'coffee';

export interface RatioRange { min: number; max: number; step: number }

/** How far the ratio slider goes for each method. AeroPress runs down to concentrate strength. */
export const RATIO_RANGE: Record<string, RatioRange> = {
    v60: { min: 14, max: 18, step: 0.5 },
    chemex: { min: 15, max: 18, step: 0.5 },
    french: { min: 12, max: 17, step: 0.5 },
    aeropress: { min: 6, max: 16, step: 0.5 },
};

/**
 * Grams of water the spent grounds keep, per gram of coffee.
 * About 2 for filter brews and closer to 3 when the coffee is decanted off an immersion.
 * A pressed AeroPress puck holds less.
 */
export const RETAINED: Record<string, number> = { v60: 2, chemex: 2, french: 3, aeropress: 1.5 };

/** Sensible limits for each basis. AeroPress holds about 250 g of water. */
export function amountLimits(method: string, basis: BrewBasis): { min: number; max: number; step: number } {
    if (basis === 'coffee') return { min: 6, max: method === 'aeropress' ? 40 : 70, step: 1 };
    return { min: 100, max: method === 'aeropress' ? 250 : 1000, step: 10 };
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/** Round to the nearest half gram: scales read to 0.1 g, but half grams are easy to hit. */
const half = (grams: number): number => Math.round(grams * 2) / 2;
/** Round water to the nearest 5 g, which is what you can pour to on a scale. */
const five = (grams: number): number => Math.round(grams / 5) * 5;

export type Strength = 'stronger' | 'balanced' | 'lighter';

export interface BrewResult {
    dose: number; water: number; cup: number; ratio: number; strength: Strength;
}

/** Parse what someone typed: accepts a comma as the decimal mark and ignores units. */
export function parseAmount(text: string): number {
    const match = text.replace(',', '.').match(/\d+(?:\.\d+)?/);
    return match ? parseFloat(match[0]) : NaN;
}

export function brewMaths(method: string, basis: BrewBasis, amount: number, ratio: number, houseRatio: number): BrewResult {
    const range = RATIO_RANGE[method] || RATIO_RANGE.v60;
    const r = clamp(ratio, range.min, range.max);
    const limits = amountLimits(method, basis);
    const value = clamp(Number.isFinite(amount) ? amount : limits.min, limits.min, limits.max);
    let dose: number;
    let water: number;
    if (basis === 'water') {
        water = five(value);
        dose = half(water / r);
    } else {
        dose = half(value);
        water = five(dose * r);
    }
    const kept = (RETAINED[method] ?? 2) * dose;
    const cup = Math.max(0, five(water - kept));
    const gap = r - houseRatio;
    const strength: Strength = gap < -0.75 ? 'stronger' : gap > 0.75 ? 'lighter' : 'balanced';
    return { dose, water, cup, ratio: r, strength };
}

/** "16" or "16.5", never "16.0". */
export function ratioText(ratio: number): string {
    return Number.isInteger(ratio) ? String(ratio) : ratio.toFixed(1);
}

/** "15" or "15.5" for grams. */
export function gramsText(grams: number): string {
    return Number.isInteger(grams) ? String(grams) : grams.toFixed(1);
}

export const STRENGTH_WORD: Record<Strength, string> = {
    stronger: 'Stronger than our house ratio',
    balanced: 'Our house ratio',
    lighter: 'Lighter than our house ratio',
};
