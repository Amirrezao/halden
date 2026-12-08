/**
 * Where each coffee grows and how it reaches us. Shared by the home page story
 * and the origin map on the about page.
 *
 * Sea times are typical door-to-warehouse transit from each export port to a UK
 * coffee warehouse. Detours away from the Red Sea can add weeks to the East
 * African routes.
 */
import type { CoffeeId } from './types.ts';

export interface Origin {
    /** Map position as a share of the map's width and height. */
    x: number; y: number;
    lat: number; lon: number;
    region: string; country: string; farm: string; harvest: string;
    /** Which way the label opens from the pin. */
    side: string;
    port: string; seaDays: number;
}

export const ORIGINS: Record<CoffeeId, Origin> = {
    c1: { x: 88.85, y: 35.59, lat: 5.9, lon: 39.2, region: 'Guji zone, Oromia', country: 'Ethiopia', farm: 'Around 600 smallholder farmers who deliver cherry to one community washing station', harvest: 'November to January', side: 'up r', port: 'Djibouti', seaDays: 40 },
    c2: { x: 15.51, y: 40.88, lat: 1.9, lon: -76.0, region: 'Pitalito, Huila', country: 'Colombia', farm: 'A group of eleven neighbouring family farms that process their coffee together', harvest: 'April to June, and a fly crop in November', side: 'down l', port: 'Cartagena', seaDays: 25 },
    c3: { x: 87.79, y: 44.74, lat: -0.6, lon: 36.9, region: 'Othaya, Nyeri', country: 'Kenya', farm: 'A farmer cooperative of about 900 members, each with a few hundred trees', harvest: 'October to December', side: 'down r', port: 'Mombasa', seaDays: 39 },
    c4: { x: 34.94, y: 75.74, lat: -22.1, lon: -45.1, region: 'Carmo de Minas, Sul de Minas', country: 'Brazil', farm: 'One family farm, now run by the third generation', harvest: 'May to August', side: 'up', port: 'Santos', seaDays: 30 },
};

/** "5.9° N, 39.2° E" */
export function latLonText(origin: Origin): string {
    const lat = Math.abs(origin.lat).toFixed(1) + '° ' + (origin.lat >= 0 ? 'N' : 'S');
    const lon = Math.abs(origin.lon).toFixed(1) + '° ' + (origin.lon >= 0 ? 'E' : 'W');
    return lat + ', ' + lon;
}
