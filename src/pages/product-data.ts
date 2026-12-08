/**
 * The full record for a coffee: every field a specialty buyer looks for, and a
 * plain-English definition behind each piece of jargon.
 *
 * Definitions open as small popovers from an info button next to the word
 * (a "toggletip": it opens on press, not on hover, so it works for touch,
 * keyboard and screen readers alike). The same definitions are listed together
 * in a glossary under the panel, so nothing is only reachable through a popover.
 */
import { BATCHES, batchFor } from '../core/batches.ts';
import { COFFEES, COFFEE_EXTRAS } from '../core/catalogue.ts';
import { ORIGINS } from '../core/origins.ts';
import type { CoffeeId } from '../core/types.ts';

export interface Term { id: string; word: string; text: string }

export const GLOSSARY: Record<string, Term> = {
    natural: { id: 'natural', word: 'Natural process', text: 'The whole cherry dries in the sun with the seed still inside, so the fruit sugars soak in. Natural coffees taste jammy and fruit-forward.' },
    washed: { id: 'washed', word: 'Washed process', text: 'The fruit is stripped off and the seeds are fermented and washed clean before drying. Washed coffees taste clean, bright and clear.' },
    doublewashed: { id: 'doublewashed', word: 'Double washed', text: 'The Kenyan way of washing: the seeds are fermented and rinsed, then soaked and washed a second time. It gives a very clean cup with sharp, juicy acidity.' },
    pulped: { id: 'pulped', word: 'Pulped natural', text: 'The skin is removed but the sticky fruit layer stays on while the seeds dry. It sits between washed and natural: sweet and round, with a little fruit.' },
    heirloom: { id: 'heirloom', word: 'Ethiopian heirloom', text: 'The many local coffee varieties that grow wild and in gardens across Ethiopia. They are rarely sorted by name, and they are behind the floral, berry-like cups the country is known for.' },
    sl: { id: 'sl', word: 'SL28 and SL34', text: 'Varieties selected at Scott Laboratories in Kenya in the 1930s. They are prized for the blackcurrant-like acidity of Kenyan coffee.' },
    caturra: { id: 'caturra', word: 'Caturra and Castillo', text: 'Caturra is a compact natural mutation of the Bourbon variety. Castillo is a Colombian variety bred to resist coffee leaf rust.' },
    bourbon: { id: 'bourbon', word: 'Yellow Bourbon', text: 'A form of the classic Bourbon variety whose cherries ripen yellow instead of red. It is known for a sweet, round cup.' },
    altitude: { id: 'altitude', word: 'Altitude', text: 'Height of the farm in metres above sea level. On higher, cooler farms the cherry ripens slowly, which concentrates its sugars and acids.' },
    screen: { id: 'screen', word: 'Screen size', text: 'Bean size, measured in 64ths of an inch. A screen 18 bean will not pass through an 18/64 inch hole, about 7.1 mm. Even sizes roast evenly; size alone does not make a coffee taste better.' },
    aa: { id: 'aa', word: 'AA', text: "Kenya's largest size grade, screen 17 and 18." },
    supremo: { id: 'supremo', word: 'Supremo', text: "Colombia's largest export size grade, screen 17 and up." },
    grade1: { id: 'grade1', word: 'Grade 1', text: "Ethiopia's top grade for green coffee: the fewest defects allowed in a sample." },
    score: { id: 'score', word: 'Cup score', text: 'A score out of 100 from trained tasters using the Specialty Coffee Association form. Coffee that scores 80 or more is specialty grade; 85 to 89.99 is called excellent and 90 and up outstanding.' },
    agtron: { id: 'agtron', word: 'Agtron', text: 'A light-meter reading of the colour of roasted, ground coffee. The higher the number, the lighter the roast. Our filter roasts sit in the 70s.' },
    fob: { id: 'fob', word: 'FOB price', text: 'Free on board: what we pay per pound of green coffee for it to be milled, bagged and loaded onto the ship at the export port. It is set in every contract, so it is the fairest figure to compare.' },
    farmgate: { id: 'farmgate', word: 'Farmgate price', text: 'What the farmers themselves receive for their coffee, before milling, transport and export costs. It is harder to pin down than FOB, so ours comes from the exporter of each lot.' },
    cprice: { id: 'cprice', word: 'C price', text: 'The New York futures price for commodity arabica. Specialty lots trade above it, but it still sets the floor many farmers are paid against.' },
    batch: { id: 'batch', word: 'Batch code', text: 'The code printed on every bag. Type it into Find my roast to see that exact roast: the date, the curve and who roasted it.' },
};

interface Field { label: string; value: string; term?: string; extra?: string }

const VARIETY_TERM: Record<CoffeeId, string> = { c1: 'heirloom', c2: 'caturra', c3: 'sl', c4: 'bourbon' };
const PROCESS_TERM: Record<CoffeeId, string> = { c1: 'natural', c2: 'washed', c3: 'doublewashed', c4: 'pulped' };
const GRADE: Record<CoffeeId, { value: string; term: string }> = {
    c1: { value: 'Grade 1', term: 'grade1' },
    c2: { value: 'Supremo, screen 17 and up', term: 'supremo' },
    c3: { value: 'AA, screen 17 and 18', term: 'aa' },
    c4: { value: 'Screen 17 and 18', term: 'screen' },
};

function fieldsFor(id: CoffeeId): Field[] {
    const coffee = COFFEES[id];
    const origin = ORIGINS[id];
    const extra = COFFEE_EXTRAS[id];
    const hit = batchFor(id);
    const batch = hit ? hit[1] : BATCHES[extra.code];
    return [
        { label: 'Producer', value: origin.farm },
        { label: 'Region', value: origin.region + ', ' + origin.country },
        { label: 'Variety', value: coffee.variety, term: VARIETY_TERM[id] },
        { label: 'Process', value: coffee.process, term: PROCESS_TERM[id] },
        { label: 'Altitude', value: coffee.alt + ' above sea level', term: 'altitude' },
        { label: 'Harvest', value: origin.harvest },
        { label: 'Grade', value: GRADE[id].value, term: GRADE[id].term },
        { label: 'Cup score', value: batch ? batch.score.toFixed(2).replace(/\.?0+$/, '') + ' out of 100' : '', term: 'score' },
        { label: 'Roast colour', value: batch ? 'Agtron ' + batch.agtron + ', ' + extra.lvlLabel.toLowerCase() : extra.lvlLabel, term: 'agtron' },
        { label: 'Batch', value: extra.code, term: 'batch', extra: '<button type="button" class="linkbtn" data-act="batchtry" data-val="' + extra.code + '" style="padding:0;font-size:14px">See this roast</button>' },
    ];
}

export function infoButton(term: Term, pid: CoffeeId): string {
    const tip = 'tip-' + pid + '-' + term.id;
    return '<button type="button" class="tip-btn" popovertarget="' + tip + '" aria-expanded="false" aria-label="What is ' + term.word + '?"><span aria-hidden="true">i</span></button>'
        + '<span id="' + tip + '" popover="auto" role="tooltip" class="tip"><strong>' + term.word + '.</strong> ' + term.text + '</span>';
}

export function dataPanel(id: CoffeeId): string {
    const fields = fieldsFor(id).filter((f) => f.value);
    const used = new Set<string>();
    const rows = fields.map((f) => {
        const term = f.term ? GLOSSARY[f.term] : null;
        if (term) used.add(term.id);
        return '<div class="dp-row"><dt class="muted">' + f.label + '</dt><dd><span>' + f.value + '</span>' + (term ? infoButton(term, id) : '') + (f.extra ? ' ' + f.extra : '') + '</dd></div>';
    }).join('');
    const glossary = [...used].map((key) => '<div><dt>' + GLOSSARY[key].word + '</dt><dd>' + GLOSSARY[key].text + '</dd></div>').join('');
    return '<section class="card dp" aria-labelledby="dp-title"><div class="dp-head"><h2 id="dp-title" class="h3">The full record</h2><p class="muted" style="margin:0;font-size:15px">Everything we know about this lot. Press <span class="tip-btn tip-demo" aria-hidden="true">i</span> for what a word means.</p></div>'
        + '<dl class="dp-list">' + rows + '</dl>'
        + '<details class="dp-glossary"><summary class="linkbtn">Coffee words on this page</summary><dl>' + glossary + '</dl></details></section>';
}

/** Keep each info button's aria-expanded in step with its popover, however it was closed. */
document.addEventListener('toggle', (event) => {
    const tip = event.target as HTMLElement;
    if (!(tip instanceof HTMLElement) || !tip.classList.contains('tip')) return;
    const open = (event as ToggleEvent).newState === 'open';
    document.querySelectorAll('[popovertarget="' + tip.id + '"]').forEach((btn) => btn.setAttribute('aria-expanded', String(open)));
}, true);
