/** The taste quiz model: answers become a taste profile, compared with each coffee's. */
import { COFFEES, COFFEE_IDS } from './catalogue.ts';
import type { CoffeeId } from './types.ts';

export const TASTE_AXES = ['Acidity', 'Sweetness', 'Body', 'Fruit', 'Cocoa'] as const;
export type Profile = [number, number, number, number, number];

/** Each coffee on the five axes, 0 to 100, from its cupping notes. */
export const COFFEE_PROFILE: Record<CoffeeId, Profile> = {
    c1: [80, 80, 40, 90, 10],
    c2: [60, 80, 60, 55, 60],
    c3: [100, 60, 60, 95, 15],
    c4: [40, 80, 100, 20, 95],
};

export interface Question {
    key: 'q1' | 'q2' | 'q3' | 'q4';
    text: string;
    hint: string;
    options: { id: string; label: string }[];
}

export const QUESTIONS: Question[] = [
    { key: 'q1', text: 'How do you brew at home?', hint: 'Some coffees are roasted for one or the other.', options: [{ id: 'filter', label: 'Filter or pour-over' }, { id: 'espresso', label: 'Espresso machine' }] },
    { key: 'q2', text: 'Which flavours do you reach for?', hint: 'Think of the fruit, chocolate or sweets you like.', options: [{ id: 'floral', label: 'Floral and berry' }, { id: 'juicy', label: 'Juicy and tart' }, { id: 'sweet', label: 'Sweet and crisp' }, { id: 'nutty', label: 'Nutty and chocolatey' }] },
    { key: 'q3', text: 'Black, or with milk?', hint: 'Milk needs a coffee with more body to come through.', options: [{ id: 'black', label: 'Black' }, { id: 'milk', label: 'With milk' }] },
    { key: 'q4', text: 'How lively do you like your cup?', hint: 'Lively means bright acidity, like biting an apple.', options: [{ id: 'bright', label: 'Bright and sparkling' }, { id: 'balanced', label: 'Balanced' }, { id: 'mellow', label: 'Smooth and mellow' }] },
];

export interface Answers { q1: string; q2: string; q3: string; q4: string }

export function validAnswers(a: Partial<Answers>): a is Answers {
    return QUESTIONS.every((q) => q.options.some((o) => o.id === a[q.key]));
}

/** Your answers drawn on the same five axes as the coffees. */
export function tasteProfile(a: Partial<Answers>): Profile {
    const p: Profile = [60, 75, 55, 55, 50];
    if (a.q4 === 'bright') p[0] = 90;
    else if (a.q4 === 'balanced') p[0] = 62;
    else if (a.q4 === 'mellow') p[0] = 35;
    if (a.q2 === 'floral') { p[3] = 90; p[4] = 10; p[1] = 72; }
    else if (a.q2 === 'juicy') { p[3] = 95; p[4] = 10; p[1] = 60; p[0] = Math.min(100, p[0] + 5); }
    else if (a.q2 === 'sweet') { p[1] = 90; p[3] = 55; p[4] = 50; }
    else if (a.q2 === 'nutty') { p[4] = 95; p[3] = 20; p[1] = 78; }
    if (a.q3 === 'milk') p[2] = 88;
    else if (a.q3 === 'black') p[2] = 48;
    if (a.q1 === 'espresso') p[2] = Math.min(100, p[2] + 8);
    return p;
}

/** How close a coffee sits to your profile, as a percentage, with a penalty for the wrong brewer. */
export function matchScore(id: CoffeeId, a: Answers): number {
    const you = tasteProfile(a);
    const it = COFFEE_PROFILE[id];
    const gap = you.reduce((sum, v, i) => sum + Math.abs(v - it[i]), 0) / you.length;
    let score = 100 - gap * 1.15;
    const tags = COFFEES[id].tags;
    if (a.q1 === 'espresso' && tags.indexOf('espresso') < 0) score -= 36;
    if (a.q1 === 'filter' && tags.indexOf('filter') < 0) score -= 12;
    return Math.round(Math.max(40, Math.min(98, score)));
}

export function ranked(a: Answers): { id: CoffeeId; score: number }[] {
    return COFFEE_IDS.map((id) => ({ id, score: matchScore(id, a) })).sort((x, y) => y.score - x.score || COFFEES[x.id].price - COFFEES[y.id].price);
}

/** The two axes where you and the coffee are closest, for a plain-language reason. */
export function closestAxes(id: CoffeeId, a: Answers): string[] {
    const you = tasteProfile(a);
    const it = COFFEE_PROFILE[id];
    return TASTE_AXES.map((name, i) => ({ name, gap: Math.abs(you[i] - it[i]) }))
        .sort((x, y) => x.gap - y.gap).slice(0, 2).map((x) => x.name.toLowerCase());
}

const REASON: Record<CoffeeId, { filter: string; espresso: string }> = {
    c1: { filter: 'Sun-dried at 2,150 m, it is our most aromatic lot and it opens up best as a slow pour-over.', espresso: 'It is a filter roast and turns sharp as espresso, so save it for a weekend pour-over.' },
    c2: { filter: 'Clean, washed and apple-sweet. The easiest cup on the menu to love every morning.', espresso: 'Roasted to work both ways. As espresso it tastes of red apple and caramel.' },
    c3: { filter: 'Double washed Kenyan coffee has the sharpest, juiciest acidity we roast. Made for filter.', espresso: 'It is a filter roast and turns sour under pressure, so brew it as filter.' },
    c4: { filter: 'Roasted for espresso, but in a French press it is round, nutty and low in acidity.', espresso: 'Low-grown and pulped natural, it pulls a thick, sweet shot that stands up to milk.' },
};

export function reasonFor(id: CoffeeId, a: Answers): string {
    return REASON[id][a.q1 === 'espresso' ? 'espresso' : 'filter'];
}

/** Answers packed into a short, readable code for a shareable link, e.g. "filter-floral-black-bright". */
export function answersCode(a: Answers): string {
    return [a.q1, a.q2, a.q3, a.q4].join('-');
}

export function answersFromCode(code: string | null): Answers | null {
    if (!code) return null;
    const [q1, q2, q3, q4] = code.toLowerCase().split('-');
    const a = { q1, q2, q3, q4 };
    return validAnswers(a) ? a : null;
}

/** A label for an answer, for the summary list. */
export function answerLabel(key: Question['key'], id: string): string {
    return QUESTIONS.find((q) => q.key === key)?.options.find((o) => o.id === id)?.label ?? id;
}
