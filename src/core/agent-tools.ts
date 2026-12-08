/**
 * WebMCP tools: the same things a shopper can do on the page, offered to browser agents
 * as named tools with clear inputs. Loaded only where the browser has the API (Chrome's
 * origin trial), so nobody else downloads this file. Every tool calls the site's own
 * code, and adding to the bag shows the usual toast, so the shopper sees what happened.
 * Paying is never a tool: the shopper does that step themselves.
 */
import { BATCHES, batchFor } from './batches.ts';
import { addToCart, cartSummary } from './cart.ts';
import { COFFEES, COFFEE_IDS, STOCK } from './catalogue.ts';
import { money } from './format.ts';
import { navigate } from './navigation.ts';
import { href, SITE_URL } from './routing.ts';
import { answersFromCode, ranked } from './taste.ts';
import type { CoffeeId } from './types.ts';

interface Tool {
    name: string;
    description: string;
    inputSchema: object;
    annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean };
    execute: (input: Record<string, unknown>) => unknown;
}
interface ModelContext { registerTool: (tool: Tool, options?: { signal?: AbortSignal }) => unknown }

const GRINDS = ['Whole bean', 'Filter', 'Espresso', 'French press'];
const FLAVOURS: Record<string, CoffeeId[]> = { fruity: ['c1', 'c3'], floral: ['c1'], citrus: ['c3'], sweet: ['c2', 'c4'], chocolatey: ['c4', 'c2'], nutty: ['c4'] };

function findId(value: unknown): CoffeeId | null {
    const text = String(value ?? '').trim().toLowerCase();
    if (!text) return null;
    return COFFEE_IDS.find((id) => id === text || COFFEES[id].name.toLowerCase() === text || COFFEES[id].name.toLowerCase().startsWith(text)) ?? null;
}

function card(id: CoffeeId) {
    const c = COFFEES[id];
    return { id, name: c.name, tastesOf: c.notes, roastedFor: c.roast, origin: c.origin, process: c.process, altitude: c.alt, price: money(c.price) + ' for 250 g', inStock: STOCK[id], page: new URL(href('product', id), SITE_URL).href };
}

const TOOLS: Tool[] = [
    {
        name: 'find_coffees',
        description: 'Lists the coffees Halden sells, optionally filtered by brewing method, flavour or a top price, with tasting notes, origin, price and stock.',
        inputSchema: { type: 'object', properties: {
            brew: { type: 'string', enum: ['filter', 'espresso'], description: 'How the shopper brews at home.' },
            flavour: { type: 'string', enum: Object.keys(FLAVOURS), description: 'A flavour the shopper likes.' },
            max_price: { type: 'number', description: 'Highest price in US dollars for a 250 g bag.' },
        } },
        annotations: { readOnlyHint: true },
        execute: ({ brew, flavour, max_price }) => COFFEE_IDS
            .filter((id) => !brew || COFFEES[id].tags.indexOf(String(brew)) >= 0)
            .filter((id) => !flavour || (FLAVOURS[String(flavour)] ?? []).indexOf(id) >= 0)
            .filter((id) => !max_price || COFFEES[id].price <= Number(max_price))
            .map(card),
    },
    {
        name: 'get_coffee',
        description: 'Gives everything about one Halden coffee: tasting notes, how it was grown and processed, the recipe we use, price and the current roast batch.',
        inputSchema: { type: 'object', properties: { coffee: { type: 'string', description: 'The coffee name, such as Guji Natural, or its id.' } }, required: ['coffee'] },
        annotations: { readOnlyHint: true },
        execute: ({ coffee }) => {
            const id = findId(coffee);
            if (!id) return { error: 'No coffee by that name. Use find_coffees to list them.' };
            const c = COFFEES[id];
            const batch = batchFor(id);
            return { ...card(id), variety: c.variety, description: c.desc, inTheCup: c.cup, recipe: c.method + ': ' + c.recipe, currentBatch: batch ? batch[0] : null };
        },
    },
    {
        name: 'match_my_taste',
        description: 'Recommends the best Halden coffee for a shopper from four answers, with a match percentage for each coffee.',
        inputSchema: { type: 'object', properties: {
            brew: { type: 'string', enum: ['filter', 'espresso'] },
            flavour: { type: 'string', enum: ['floral', 'juicy', 'sweet', 'nutty'] },
            milk: { type: 'string', enum: ['black', 'milk'] },
            liveliness: { type: 'string', enum: ['bright', 'balanced', 'mellow'], description: 'How much bright acidity they like.' },
        }, required: ['brew', 'flavour', 'milk', 'liveliness'] },
        annotations: { readOnlyHint: true },
        execute: ({ brew, flavour, milk, liveliness }) => {
            const answers = answersFromCode([brew, flavour, milk, liveliness].join('-'));
            if (!answers) return { error: 'One of the answers is not one of the allowed values.' };
            return ranked(answers).map(({ id, score }) => ({ coffee: COFFEES[id].name, match: score + '%' }));
        },
    },
    {
        name: 'add_to_bag',
        description: 'Adds a Halden coffee to the shopper\'s bag. Confirm the coffee, size, grind and quantity with the shopper first. Does not check out or pay.',
        inputSchema: { type: 'object', properties: {
            coffee: { type: 'string', description: 'The coffee name, such as Nyeri AA.' },
            size: { type: 'string', enum: ['250 g', '1 kg'] },
            grind: { type: 'string', enum: GRINDS },
            quantity: { type: 'integer', minimum: 1, maximum: 10 },
            subscribe: { type: 'boolean', description: 'True for a subscription every two weeks at 15% off.' },
        }, required: ['coffee'] },
        annotations: { readOnlyHint: false },
        execute: ({ coffee, size, grind, quantity, subscribe }) => {
            const id = findId(coffee);
            if (!id) return { error: 'No coffee by that name. Use find_coffees to list them.' };
            const g = GRINDS.indexOf(String(grind)) >= 0 ? String(grind) : 'Whole bean';
            const qty = Math.min(10, Math.max(1, Math.round(Number(quantity) || 1)));
            addToCart(id, size === '1 kg' ? '1000' : '250', g, Boolean(subscribe), qty);
            const bag = cartSummary();
            return { added: qty + ' × ' + COFFEES[id].name + ', ' + (size === '1 kg' ? '1 kg' : '250 g') + ', ' + g, bagItems: bag.count, bagSubtotal: money(bag.subtotalN) };
        },
    },
    {
        name: 'view_bag',
        description: 'Shows what is in the shopper\'s bag and the subtotal.',
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: true },
        execute: () => {
            const bag = cartSummary();
            return { items: bag.lines.map((l) => ({ name: l.name, quantity: l.qty, details: l.meta, total: l.total })), subtotal: money(bag.subtotalN) };
        },
    },
    {
        name: 'go_to_checkout',
        description: 'Opens the bag page so the shopper can review it and check out. The shopper pays themselves.',
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: false },
        execute: () => {
            navigate('cart');
            return 'The bag is open on screen.';
        },
    },
    {
        name: 'look_up_batch',
        description: 'Looks up a roast batch by the code on a Halden bag, such as HB-0114: the coffee, who roasted it, the roast time, colour and cup score.',
        inputSchema: { type: 'object', properties: { code: { type: 'string', description: 'Batch code, for example HB-0114.' } }, required: ['code'] },
        annotations: { readOnlyHint: true },
        execute: ({ code }) => {
            const key = String(code ?? '').trim().toUpperCase();
            const b = BATCHES[key];
            if (!b) return { error: 'No batch with that code. Codes look like HB-0114.' };
            return { batch: key, coffee: COFFEES[b.id].name, roaster: b.roaster, roastedDaysAgo: b.ago, roastSeconds: b.time, firstCrackSeconds: b.fc, agtron: b.agtron, cupScore: b.score, certificate: new URL(href('roast'), SITE_URL).href + '?batch=' + key };
        },
    },
];

export function registerAgentTools(): void {
    const context = ((document as unknown as { modelContext?: ModelContext }).modelContext ?? (navigator as unknown as { modelContext?: ModelContext }).modelContext);
    if (!context || typeof context.registerTool !== 'function') return;
    for (const tool of TOOLS) {
        try {
            void Promise.resolve(context.registerTool(tool)).catch(() => {});
        }
        catch {
            // An unsupported option or a tool already registered: the rest still register.
        }
    }
}
