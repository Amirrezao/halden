/** Roast batches, looked up by the code printed on each bag. */
import type { Batch } from './types.ts';

export const BATCHES: Record<string, Batch> = { "HB-0114": { id: "c1", ago: 3, time: 552, fc: 455, charge: 204, drop: 201, size: "12 kg", agtron: 78, score: 88.5, roaster: "Lena" }, "HB-0227": { id: "c2", ago: 3, time: 590, fc: 470, charge: 206, drop: 205, size: "15 kg", agtron: 70, score: 86.75, roaster: "Kofi" }, "HB-0309": { id: "c3", ago: 6, time: 565, fc: 462, charge: 205, drop: 202, size: "12 kg", agtron: 76, score: 89, roaster: "Lena" }, "HB-0441": { id: "c4", ago: 6, time: 640, fc: 505, charge: 208, drop: 211, size: "15 kg", agtron: 58, score: 85.5, roaster: "Kofi" } };

/** The batch currently on sale for each coffee. */
export function batchFor(coffeeId: string): [string, Batch] | null {
    const hit = Object.entries(BATCHES).find(([, batch]) => batch.id === coffeeId);
    return hit || null;
}
