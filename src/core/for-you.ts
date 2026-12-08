/**
 * "Picked for you", kept on this device only. Off until the visitor turns it on (UK PECR:
 * storing on a device needs consent unless it is essential to a service they asked for),
 * nothing is ever sent anywhere, and everything can be seen and forgotten in one place.
 */
import { COFFEES, COFFEE_IDS } from './catalogue.ts';
import { state } from './state.ts';
import { FOR_YOU_KEY } from './storage-keys.ts';
import { answerLabel, answersFromCode, COFFEE_PROFILE, TASTE_AXES, tasteProfile, type Profile } from './taste.ts';
import type { CoffeeId } from './types.ts';

export interface Memory { views: Partial<Record<CoffeeId, number>>; adds: Partial<Record<CoffeeId, number>>; quiz: string; since: string }

function read(): Memory | null {
    try {
        const raw = localStorage.getItem(FOR_YOU_KEY);
        if (!raw) return null;
        const m = JSON.parse(raw) as Memory;
        return m && typeof m === 'object' && m.views && m.adds ? m : null;
    }
    catch {
        return null;
    }
}

let memory: Memory | null = read();

function save(): void {
    try {
        if (memory) localStorage.setItem(FOR_YOU_KEY, JSON.stringify(memory));
        else localStorage.removeItem(FOR_YOU_KEY);
    }
    catch {
    }
}

export function forYouOn(): boolean {
    return memory !== null;
}

export function forYouMemory(): Memory | null {
    return memory;
}

export function turnOnForYou(): void {
    memory = { views: {}, adds: {}, quiz: '', since: new Date().toISOString().slice(0, 10) };
    save();
}

export function forgetForYou(): void {
    memory = null;
    save();
}

export function noteView(id: CoffeeId): void {
    if (!memory) return;
    memory.views[id] = (memory.views[id] || 0) + 1;
    save();
}

export function noteAdd(id: string): void {
    if (!memory || !(id in COFFEES)) return;
    const key = id as CoffeeId;
    memory.adds[key] = (memory.adds[key] || 0) + 1;
    save();
}

export function noteQuiz(code: string): void {
    if (!memory || memory.quiz === code) return;
    memory.quiz = code;
    save();
}

// One view per visit to a coffee's page, not one per re-render. Called after each render
// by the product page module (core modules cannot hook render without an import cycle).
let lastSeen = '';
export function noteRoute(): void {
    const here = state.route === 'product' ? state.pid : '';
    if (here && here !== lastSeen) noteView(here);
    lastSeen = here;
}

export interface Pick { id: CoffeeId; score: number; reasons: string[] }

function blend(parts: [Profile, number][]): Profile | null {
    const total = parts.reduce((s, [, w]) => s + w, 0);
    if (!total) return null;
    return [0, 1, 2, 3, 4].map((i) => Math.round(parts.reduce((s, [p, w]) => s + p[i] * w, 0) / total)) as Profile;
}

/** The best coffee for the taste this device has seen, with plain reasons. Null without signals. */
export function forYouPick(): Pick | null {
    if (!memory) return null;
    const m = memory;
    const interest = (id: CoffeeId) => (m.views[id] || 0) + (m.adds[id] || 0) * 3;
    const answers = answersFromCode(m.quiz);
    const parts: [Profile, number][] = COFFEE_IDS.filter((id) => interest(id) > 0).map((id) => [COFFEE_PROFILE[id], interest(id)]);
    if (answers) parts.push([tasteProfile(answers), 4]);
    const taste = blend(parts);
    if (!taste) return null;
    const closeness = (id: CoffeeId) => 100 - COFFEE_PROFILE[id].reduce((s, v, i) => s + Math.abs(v - taste[i]), 0) / 5;
    // Suggest something they have not added yet; only when every coffee is in, suggest the closest again.
    const fresh = COFFEE_IDS.filter((id) => !m.adds[id]);
    const ranked = (fresh.length ? fresh : COFFEE_IDS).map((id) => ({ id, score: closeness(id) })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const reasons: string[] = [];
    const looked = COFFEE_IDS.filter((id) => m.views[id]).sort((a, b) => (m.views[b] || 0) - (m.views[a] || 0));
    if (looked.length) reasons.push('You looked at ' + looked.slice(0, 2).map((id) => COFFEES[id].name + (m.views[id]! > 1 ? ' ' + m.views[id] + ' times' : '')).join(' and ') + '.');
    const added = COFFEE_IDS.filter((id) => m.adds[id]);
    if (added.length) reasons.push('You added ' + added.map((id) => COFFEES[id].name).join(' and ') + ' to your bag.');
    if (answers) reasons.push('Your taste quiz said ' + answerLabel('q2', answers.q2).toLowerCase() + ', ' + answerLabel('q4', answers.q4).toLowerCase() + '.');
    const near = TASTE_AXES.map((name, i) => ({ name, gap: Math.abs(COFFEE_PROFILE[best.id][i] - taste[i]) })).sort((a, b) => a.gap - b.gap).slice(0, 2).map((x) => x.name.toLowerCase());
    reasons.push(COFFEES[best.id].name + ' sits closest to that on ' + near[0] + ' and ' + near[1] + (m.adds[best.id] ? '.' : ', and it is not in your bag yet.'));
    return { id: best.id, score: Math.round(closeness(best.id)), reasons };
}
