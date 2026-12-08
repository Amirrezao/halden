/** Shop page: filters, sorting and the coffee cards. */
import { COFFEES, COFFEE_EXTRAS, COFFEE_IDS, FLIGHT_PRICE, STOCK, ratingSummary } from '../core/catalogue.ts';
import { registerActions } from '../core/events.ts';
import { money } from '../core/format.ts';
import { href } from '../core/routing.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import { runTransition } from '../core/transitions.ts';
import { onRendered } from '../core/render.ts';
import type { Route, State } from '../core/types.ts';
import { chips, coffeeVars, roastLevel, starRow, tastingNotes } from '../core/ui.ts';
import { flavourSummary, flavourWheel } from './flavour-wheel.ts';
import { forYouCard } from './for-you-card.ts';

// ---------------------------------------------------------------------------
// Shop page
// ---------------------------------------------------------------------------
/** The route on screen after the last render: the cards only cascade in when the shop is new. */
let shownRoute = '';
onRendered(() => {
    shownRoute = state.route;
});

export function shopPage() {
    let visible = COFFEE_IDS.filter((id) => (state.filter === "all" || COFFEES[id].tags.indexOf(state.filter) >= 0) && (state.fFlav === "all" || COFFEE_EXTRAS[id].flav.indexOf(state.fFlav) >= 0) && (state.fNote === "all" || COFFEES[id].n.indexOf(state.fNote) >= 0) && (state.fRoast === "all" || COFFEE_EXTRAS[id].group === state.fRoast));
    const roastOptions = [{ id: "all", label: "Any roast" }, { id: "light", label: "Light" }, { id: "medium", label: "Medium" }].map((option) => {
        return { id: option.id, label: option.label, on: state.fRoast === option.id };
    });
    const activeFilters = (state.filter !== "all" ? 1 : 0) + (state.fFlav !== "all" ? 1 : 0) + (state.fNote !== "all" ? 1 : 0) + (state.fRoast !== "all" ? 1 : 0);
    if (state.sort === "price") {
        visible = visible.slice().sort((idA, idB) => COFFEES[idA].price - COFFEES[idB].price);
    }
    if (state.sort === "altitude") {
        visible = visible.slice().sort((idA, idB) => COFFEES[idB].altN - COFFEES[idA].altN);
    }
    const brewOptions = [{ id: "all", label: "All" }, { id: "filter", label: "Filter" }, { id: "espresso", label: "Espresso" }].map((option) => {
        return { id: option.id, label: option.label, on: state.filter === option.id };
    });
    const sortOptions = [{ id: "featured", label: "Featured" }, { id: "price", label: "Price, low to high" }, { id: "altitude", label: "Altitude, high to low" }].map((option) => {
        return { id: option.id, label: option.label, on: state.sort === option.id };
    });
    const cards = visible.map((id, index) => {
        const coffee = COFFEES[id];
        // The badges share one wrapping row, so a long altitude and "Low stock" never overlap.
        const badges = '<span class="sc-badges"><span class="glass mono">' + coffee.no + ' / ' + coffee.alt + '</span>' + (STOCK[id] < 20 ? '<span class="glass mono sc-low">Low stock</span>' : '') + '</span>';
        return '<article class="card shop-card" data-key="' + id + '" style="' + coffeeVars(id) + '--i:' + index + '"><div class="sc-grid"><div class="sc-media"><a class="tile" href="' + href("product", id) + '" data-act="open" data-id="' + id + '" aria-label="View ' + coffee.name + '" style="border-radius:20px;overflow:hidden"><span class="art a' + coffee.art.slice(1) + '">' + badges + '</span></a><button type="button" class="qv-btn glass" data-act="qv" data-id="' + id + '" aria-label="Quick view ' + coffee.name + '" aria-haspopup="dialog">Quick view</button></div><div class="sc-info"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px"><h2 class="h3">' + coffee.name + '</h2><span class="mono muted">' + coffee.roast + "</span></div>" + tastingNotes(id, "sm") + '<p class="mono muted" style="margin:0;letter-spacing:.02em;text-transform:none;font-size:13px">' + coffee.origin + " \xB7 " + coffee.process + '</p><span style="display:flex;align-items:center;gap:8px;font-size:14px"><span class="sr">Rated ' + ratingSummary(id).avg + " out of 5. </span>" + starRow(ratingSummary(id).avg, 15) + '<span class="muted" aria-hidden="true">' + ratingSummary(id).avg.toFixed(1) + " (" + ratingSummary(id).n + ")</span></span>" + roastLevel(id) + '<div class="mono" style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px 12px;letter-spacing:0;text-transform:none;font-size:13px;padding-top:12px;border-top:1px solid var(--rule)"><span class="muted">Acidity</span><span aria-hidden="true" style="height:6px;border-radius:6px;background:var(--track)"><span style="display:block;height:100%;border-radius:6px;width:' + coffee.acid + ';background:var(--ink)"></span></span><span class="muted">Sweetness</span><span aria-hidden="true" style="height:6px;border-radius:6px;background:var(--track)"><span style="display:block;height:100%;border-radius:6px;width:' + coffee.sweet + ';background:var(--ink)"></span></span><span class="muted">Body</span><span aria-hidden="true" style="height:6px;border-radius:6px;background:var(--track)"><span style="display:block;height:100%;border-radius:6px;width:' + coffee.body + ';background:var(--ink)"></span></span></div><div style="margin-top:auto;padding-top:10px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px"><span style="font-size:24px;font-weight:700;letter-spacing:-.03em">' + money(coffee.price) + '<span class="muted" style="font-size:14px;font-weight:500;letter-spacing:0"> / 250 g</span></span><button type="button" class="btn btn-acc" data-act="quickadd" data-id="' + id + '" style="background:' + ACCENT + ';min-height:46px;padding:0 20px;font-size:15px">Add</button></div></div></div></article>';
    }).join("");
    return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:36px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px 40px"><div style="display:flex;flex-direction:column;gap:12px"><p class="mono muted" style="margin:0">Shop / ' + visible.length + (visible.length === 1 ? " coffee" : " coffees") + '</p><h1 class="h1" style="font-size:clamp(48px,7vw,104px)">All <span class="serif">coffees.</span></h1></div><div style="display:flex;flex-direction:column;gap:10px"><div role="group" aria-label="Filter by brew style" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(brewOptions, "filter") + '</div><div role="group" aria-label="Sort" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(sortOptions, "sort").replace(/class="chip"/g, 'class="chip" style="min-height:44px;font-size:14px"') + '</div></div></div><div class="card shop-filters">' + flavourWheel() + '<div class="shop-filters-side"><p class="muted" style="margin:0;font-size:15px">' + flavourSummary() + '</p><div role="group" aria-label="Filter by roast level" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(roastOptions, "frs").replace(/class="chip"/g, 'class="chip" style="min-height:44px;font-size:14px"') + '</div><span aria-live="polite" class="mono muted" style="letter-spacing:0;text-transform:none;font-size:13px">' + visible.length + " of 4 shown</span>" + (activeFilters ? '<button type="button" class="linkbtn" data-act="fclear">Clear filters</button>' : "") + "</div></div>" + forYouCard() + (visible.length ? '<div class="shop-grid"' + (shownRoute !== 'shop' ? ' data-enter' : '') + '>' + cards + "</div>" : '<div class="card" style="padding:clamp(28px,5vw,56px);display:flex;flex-direction:column;align-items:flex-start;gap:14px"><h2 class="h3">No coffee matches all of that.</h2><p class="muted" style="margin:0">With four coffees, some combinations come up empty. Loosen a filter, or start again.</p><button type="button" class="btn btn-ink" data-act="fclear">Clear filters</button></div>') + '<div class="card" style="padding:12px;display:flex;flex-wrap:wrap;align-items:center;gap:20px 32px"><span aria-hidden="true" class="art af" style="width:min(220px,100%);aspect-ratio:1/1;border-radius:20px;flex:none"></span><div style="flex:1 1 300px;min-width:0;display:flex;flex-direction:column;gap:10px;padding:8px"><span class="mono" style="color:var(--accent-text)">New \xB7 gift-ready</span><h2 class="h2" style="font-size:clamp(30px,3.4vw,48px)">The Tasting <span class="serif">Flight.</span></h2><p class="muted" style="margin:0;max-width:34em">All four coffees in 150 g bags. The easiest way to find your favourite, or to send one as a gift with a handwritten note.</p></div><div style="display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:8px 16px 8px 8px"><span style="font-size:28px;font-weight:700;letter-spacing:-.03em">' + money(FLIGHT_PRICE) + '<span class="muted" style="font-size:14px;font-weight:500;letter-spacing:0"> / 4 \xD7 150 g</span></span><button type="button" class="btn btn-ink" data-act="flight">See the flight</button></div></div></main>';
}

/** Filter and sort changes rearrange the cards inside a view transition: cards that stay
    glide to their new place, cards that leave shrink away, cards that join grow in. */
function rearrange(patch: Partial<State>) {
    runTransition({ types: ["shop"], update: () => setState(patch) });
}

registerActions({
    filter: ({ val }) => {
        rearrange({ filter: val });
    },
    sort: ({ val }) => {
        rearrange({ sort: val });
    },
    ffl: ({ val }) => {
        // A family and a single note are alternatives: choosing one clears the other.
        rearrange({ fFlav: val, fNote: "all" });
    },
    fnote: ({ val }) => {
        rearrange({ fNote: val, fFlav: "all" });
    },
    frs: ({ val }) => {
        rearrange({ fRoast: val });
    },
    fclear: () => {
        rearrange({ fFlav: "all", fNote: "all", fRoast: "all", filter: "all" });
    },
});

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { shop: shopPage };
