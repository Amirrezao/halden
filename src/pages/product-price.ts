/**
 * Price transparency: what we paid for this coffee, set against public
 * reference prices, and where the money from one bag goes.
 *
 * Reference prices are real (December 2026). The prices paid and the bag
 * breakdown are sample figures for this concept brand and are labelled so on
 * the page.
 */
import { COFFEES } from '../core/catalogue.ts';
import { money } from '../core/format.ts';
import type { CoffeeId } from '../core/types.ts';
import { GLOSSARY, infoButton } from './product-data.ts';

/** Public references, USD per pound of green coffee. */
const REFERENCE = {
    cPrice: 2.70,          // ICE arabica futures, early December 2026
    fairtrade: 2.20,       // Fairtrade minimum for washed arabica, $2.00, plus the $0.20 premium (from 1 Dec 2026)
    specialtyMedian: 4.39, // Median FOB, green specialty coffee, 2024/25 (Specialty Coffee Transaction Guide)
};

/** Sample figures: FOB paid per pound, and the share the exporter reports reached the farmers. */
const PAID: Record<CoffeeId, { fob: number; farmgateShare: number }> = {
    c1: { fob: 6.40, farmgateShare: 0.68 },
    c2: { fob: 5.20, farmgateShare: 0.74 },
    c3: { fob: 7.10, farmgateShare: 0.71 },
    c4: { fob: 4.60, farmgateShare: 0.79 },
};

/**
 * A 250 g bag of roasted coffee starts as about 0.29 kg of green coffee (a light roast loses
 * roughly 14% of its weight), which is about 0.65 lb.
 */
const GREEN_LB_PER_BAG = 0.25 / 0.86 / 0.4536;

interface Slice { label: string; value: number; tone: string }

function breakdown(id: CoffeeId): Slice[] {
    const price = COFFEES[id].price;
    const green = GREEN_LB_PER_BAG * PAID[id].fob;
    const fixed: Slice[] = [
        { label: 'The green coffee', value: green, tone: 'var(--c)' },
        { label: 'Sea freight, insurance and import', value: 0.45, tone: 'oklch(62% 0.06 230)' },
        { label: 'Roasting: people, energy, rent', value: 3.10, tone: 'var(--roast-medium)' },
        { label: 'Bag, valve and label', value: 0.90, tone: 'oklch(78% 0.04 80)' },
        { label: 'Packing and dispatch', value: 1.60, tone: 'oklch(55% 0.03 60)' },
    ];
    const used = fixed.reduce((sum, s) => sum + s.value, 0);
    return [...fixed, { label: 'Running the business, and our margin', value: Math.max(0, price - used), tone: 'var(--ink)' }];
}

const dollars = (n: number) => '$' + n.toFixed(2);
const pct = (n: number, of: number) => (n / of * 100).toFixed(1) + '%';

export function pricePanel(id: CoffeeId): string {
    const coffee = COFFEES[id];
    const paid = PAID[id];
    const farmgate = paid.fob * paid.farmgateShare;
    const scaleMax = Math.ceil(Math.max(paid.fob, REFERENCE.specialtyMedian) + 0.5);
    const bars: [string, number, string, string][] = [
        ['We paid, FOB', paid.fob, 'var(--c)', infoButton(GLOSSARY.fob, id)],
        ['Of which reached the farmers', farmgate, 'color-mix(in oklch, var(--c) 55%, var(--card))', infoButton(GLOSSARY.farmgate, id)],
        ['Specialty median, 2024/25', REFERENCE.specialtyMedian, 'var(--muted)', ''],
        ['Commodity arabica (C price)', REFERENCE.cPrice, 'color-mix(in oklch, var(--ink) 42%, var(--card))', infoButton(GLOSSARY.cprice, id)],
        ['Fairtrade minimum with premium', REFERENCE.fairtrade, 'color-mix(in oklch, var(--ink) 42%, var(--card))', ''],
    ];
    const rows = bars.map(([label, value, tone, tip], i) => '<div class="pp-row' + (i < 2 ? ' ours' : '') + '"><dt>' + label + tip + '</dt><dd><span class="pp-bar" aria-hidden="true"><span style="width:' + pct(value, scaleMax) + ';background:' + tone + '"></span></span><span class="pp-num">' + dollars(value) + '<span class="muted"> /lb</span></span></dd></div>').join('');
    const slices = breakdown(id);
    const stack = slices.map((s) => '<span style="flex:' + s.value.toFixed(3) + ';background:' + s.tone + '"></span>').join('');
    const legend = slices.map((s) => '<tr><th scope="row"><span class="pp-key" style="background:' + s.tone + '" aria-hidden="true"></span>' + s.label + '</th><td>' + dollars(s.value) + '</td><td class="muted">' + pct(s.value, coffee.price) + '</td></tr>').join('');
    const times = (paid.fob / REFERENCE.cPrice).toFixed(1);
    return '<section class="card pp" aria-labelledby="pp-title"><div class="dp-head"><h2 id="pp-title" class="h3">What we paid</h2><p class="pp-sample mono">Sample figures for a concept brand · reference prices are real</p></div>'
        + '<p class="serif" style="margin:0;font-size:clamp(22px,2.2vw,28px);line-height:1.2">We paid ' + dollars(paid.fob) + ' a pound for this coffee: ' + times + ' times the commodity price.</p>'
        + '<div class="pp-grid"><div><h3 class="pp-h">Per pound of green coffee</h3><dl class="pp-bars">' + rows + '</dl><p class="muted pp-note">Reference prices: arabica futures in early December 2026; the Fairtrade minimum for washed arabica from 1 December 2026; the median price in the Specialty Coffee Transaction Guide.</p></div>'
        + '<div><h3 class="pp-h">Where your ' + money(coffee.price) + ' goes</h3><div class="pp-stack" aria-hidden="true">' + stack + '</div>'
        + '<table class="pp-table"><caption class="sr">How the price of one 250 g bag of ' + coffee.name + ' breaks down</caption><tbody>' + legend + '</tbody><tfoot><tr><th scope="row">One 250 g bag</th><td>' + money(coffee.price) + '</td><td class="muted">100%</td></tr></tfoot></table>'
        + '<p class="muted pp-note">A 250 g bag starts as about 0.29 kg of green coffee, because a light roast loses around a seventh of its weight.</p></div></div></section>';
}
