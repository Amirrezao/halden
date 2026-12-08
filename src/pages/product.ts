/** Product page: options, 3D bag, recipe, details and reviews. */
import { afterPaint } from '../core/schedule.ts';
import { addToCart, unitPrice } from '../core/cart.ts';
import { BREW_METHODS, COFFEES, COFFEE_EXTRAS, COFFEE_IDS, brewSteps, nextRoastDayLabel, ratingSummary, reviewsFor, stockBadge } from '../core/catalogue.ts';
import type { ActionContext } from '../core/events.ts';
import { onFieldInput, onFormSubmit, registerActions } from '../core/events.ts';
import { clock, escapeHtml, money } from '../core/format.ts';
import { flyToBag, navigate } from '../core/navigation.ts';
import { reducedMotion } from '../core/preferences.ts';
import { onRendered } from '../core/render.ts';
import { href } from '../core/routing.ts';
import { ACCENT, bagView, setState, state } from '../core/state.ts';
import { stopTimer } from '../core/timer.ts';
import type { BrewStep, CoffeeId, Review, ReviewFieldKey, Route } from '../core/types.ts';
import { chips, coffeeVars, roastLevel, starRow, tastingNotes } from '../core/ui.ts';
import { dataPanel } from './product-data.ts';
import { noteRoute } from '../core/for-you.ts';
import { pricePanel } from './product-price.ts';
import { arAvailable, startBagAR, syncBag3d, turnBag3d, warmBag3d } from '../scene/bag3d.ts';

// ---------------------------------------------------------------------------
// Product page
// ---------------------------------------------------------------------------
export function productPage() {
    const coffee = COFFEES[state.pid];
    const price = unitPrice(state.pid, state.pSize, state.pSub);
    const purchaseOptions = [{ id: "once", label: "One-time" }, { id: "sub", label: "Subscribe, save 15%" }].map((option) => {
        return { id: option.id, label: option.label, on: (state.pSub ? "sub" : "once") === option.id };
    });
    const sizeOptions = [{ id: "250", label: "250 g, " + money(unitPrice(state.pid, "250", state.pSub)) }, { id: "1000", label: "1 kg, " + money(unitPrice(state.pid, "1000", state.pSub)) }].map((option) => {
        return { id: option.id, label: option.label, on: state.pSize === option.id };
    });
    const grindOptions = ["Whole bean", "Filter", "Espresso", "French press"].map((grind) => {
        return { id: grind, label: grind, on: state.pGrind === grind };
    });
    const related = COFFEE_IDS.filter((id) => id !== state.pid).map((id) => {
        const other = COFFEES[id];
        return '<a class="tile" href="' + href("product", id) + '" data-act="open" data-id="' + id + '"><span class="art a' + other.art.slice(1) + '" style="display:flex;flex-direction:column;justify-content:flex-end;aspect-ratio:16/11;border-radius:28px;color:var(--white)"><span style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px;padding:48px 20px 18px;background:linear-gradient(transparent,oklch(13.90% 0.0091 52.63 / .5) 35%,oklch(13.90% 0.0091 52.63 / .86))"><span style="display:flex;flex-direction:column;gap:4px"><span style="font-size:28px;font-weight:700;letter-spacing:-.04em;line-height:1">' + other.name + '</span><span class="serif" style="font-size:19px;line-height:1.15">' + other.notes + '</span></span><span style="font-weight:700">' + money(other.price) + "</span></span></span></a>";
    }).join("");
    const nextRoast = nextRoastDayLabel();
    return '<main class="wrap" style="' + coffeeVars(state.pid) + 'padding-top:clamp(28px,4vw,48px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:clamp(40px,6vw,80px)"><div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:32px 56px"><div style="flex:1.1 1 420px;min-width:0;display:flex;flex-direction:column;gap:14px"><nav aria-label="Breadcrumb" class="mono muted" style="display:flex;align-items:center;gap:8px"><button type="button" class="linkbtn mono" data-act="shop" style="padding:12px 0">Shop</button><span aria-hidden="true">/</span><span>' + coffee.name + "</span></nav>" + productViewer(state.pid) + '</div><div style="flex:1 1 400px;min-width:0;display:flex;flex-direction:column;gap:22px;padding-top:clamp(0px,3vw,48px)"><p class="mono muted" style="margin:0">' + coffee.no + " / " + coffee.roast + ' roast</p><h1 class="h1" style="font-size:clamp(48px,6.4vw,96px)">' + coffee.name + '</h1><button type="button" class="linkbtn" data-act="torv" style="align-self:flex-start;display:inline-flex;align-items:center;gap:10px;text-decoration:none;padding:6px 0">' + starRow(ratingSummary(state.pid).avg, 18) + "<span>" + ratingSummary(state.pid).avg.toFixed(1) + " \xB7 <u>" + ratingSummary(state.pid).n + ' ratings</u></span></button><p class="serif" style="margin:0;font-size:clamp(26px,2.6vw,34px);line-height:1.15">' + coffee.notes + "</p>" + tastingNotes(state.pid) + '<p style="margin:0;max-width:34em">' + coffee.desc + '</p><div style="display:flex;flex-direction:column;gap:10px"><span class="mono muted" id="pt-label">Purchase</span><div role="group" aria-labelledby="pt-label" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(purchaseOptions, "ptype") + '</div></div><div style="display:flex;flex-direction:column;gap:10px"><span class="mono muted" id="ps-label">Bag size</span><div role="group" aria-labelledby="ps-label" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(sizeOptions, "psize") + '</div></div><div style="display:flex;flex-direction:column;gap:10px"><span class="mono muted" id="pg-label">Grind</span><div role="group" aria-labelledby="pg-label" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(grindOptions, "pgrind") + '</div></div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding-top:18px;border-top:1px solid var(--rule-strong)"><div role="group" aria-label="Quantity" style="display:flex;align-items:center;gap:12px"><button type="button" class="step-btn" data-act="pqty" data-val="-1" aria-label="One fewer">&minus;</button><span aria-live="polite" style="min-width:1.4em;text-align:center;font-size:24px;font-weight:700;font-variant-numeric:tabular-nums">' + state.pQty + '</span><button type="button" class="step-btn" data-act="pqty" data-val="1" aria-label="One more">+</button></div><button type="button" class="btn btn-acc" data-act="padd" style="background:' + ACCENT + ';flex:1 1 220px;min-height:60px;font-size:18px">Add to bag, ' + money(price * state.pQty) + "</button></div>" + stockBadge(state.pid) + '<button type="button" class="linkbtn" data-act="batchtry" data-val="' + COFFEE_EXTRAS[state.pid].code + '" style="align-self:flex-start;padding:4px 0;font-size:15px">Find this roast: batch ' + COFFEE_EXTRAS[state.pid].code + '</button><p class="muted" style="margin:0;font-size:15px">' + (state.pSub ? "Delivered every two weeks. Cancel any time." : "One-time purchase.") + " Roasted " + nextRoast + ', sent within 48 hours.</p></div></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:20px"><div class="card" style="padding:28px;display:flex;flex-direction:column;gap:18px"><h2 class="h3">In the cup</h2><dl class="cup-meters">' + ["Acidity", "Sweetness", "Body"].map((label, i) => { const pct = [coffee.acid, coffee.sweet, coffee.body][i]; return '<div><dt class="muted">' + label + '</dt><dd><span class="cup-bar" aria-hidden="true"><span style="width:' + pct + '"></span></span><span class="cup-word">' + levelWord(pct) + '</span></dd></div>'; }).join("") + '</dl><p class="muted" style="margin:0;font-size:15px">' + coffee.cup + "</p>" + roastLevel(state.pid, true) + "</div>" + recipeCard(state.pid) + "</div>" + dataPanel(state.pid) + pricePanel(state.pid) + growerLink(state.pid) + deliveryPanel() + reviewsBlock(state.pid) + '<div class="cv-auto" style="display:flex;flex-direction:column;gap:24px"><h2 class="h2" style="font-size:clamp(32px,4vw,52px)">You might <span class="serif">also like</span></h2><div class="g3k" style="gap:20px">' + related + "</div></div></main>";
}

/** Turn a meter width into words, so the bars are not the only way to read it. */
function levelWord(pct: string): string {
    const n = parseInt(pct, 10);
    return n >= 100 ? 'Very high' : n >= 80 ? 'High' : n >= 60 ? 'Medium' : n >= 40 ? 'Low' : 'Very low';
}

registerActions({
    bagar: () => {
        startBagAR();
    },
    pview: ({ val }) => {
        setState({ pView: val });
        const viewBtn = document.querySelector<HTMLElement>('[data-act="pview"][data-val="' + val + '"]');
        if (viewBtn) {
            viewBtn.focus();
        }
    },
    ptype: ({ val }) => {
        setState({ pSub: val === "sub" });
    },
    psize: ({ val }) => {
        setState({ pSize: val });
    },
    pgrind: ({ val }) => {
        setState({ pGrind: val });
    },
    pqty: ({ val }) => {
        setState({ pQty: Math.max(1, Math.min(12, state.pQty + parseInt(val, 10))) });
    },
    padd: ({ el }) => {
        const addRect = el.getBoundingClientRect();
        addToCart(state.pid, state.pSize, state.pGrind, state.pSub, state.pQty);
        afterPaint(() => flyToBag({ getBoundingClientRect: () => addRect }));
    },
    brewthis: ({ id }) => {
        stopTimer();
        navigate("brew", { method: COFFEE_EXTRAS[id].mkey, brewBasis: "water", brewAmt: 250, elapsed: 0, running: false });
    },
    openrv: (ctx) => scrollToReviews(true, ctx),
    torv: (ctx) => scrollToReviews(false, ctx),
    rvstar: ({ val }) => {
        setState({ rvStars: parseInt(val, 10), rvErr: "" });
    },
    bagturn: ({ val }) => {
        rotateBag(bagView.angle + parseInt(val, 10), true);
    },
});

function scrollToReviews(open: boolean, { id }: ActionContext): void {
    if (open) {
        bagView.idle = true;
        bagView.angle = -28;
        navigate("product", { pid: id, pView: "photo", pQty: 1, pSize: "250", pSub: false, pGrind: "Whole bean", rvStars: 0, rvMsg: "", rvErr: "", rvText: "" });
    }
    setTimeout(() => {
        const section = document.getElementById("reviews");
        if (section) {
            section.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
        }
    }, 80);
}

onFormSubmit("review", () => {
    const text = state.rvText.trim();
    if (!state.rvStars) {
        setState({ rvErr: "Choose a star rating first.", rvMsg: "" });
        return;
    }
    if (text.length < 4) {
        setState({ rvErr: "Tell us a little about how it tasted.", rvMsg: "" });
        const textarea = document.getElementById("rv-text");
        if (textarea) {
            textarea.focus();
        }
        return;
    }
    state.myReviews[state.pid] = ([{ n: state.rvName.trim() || "You", s: state.rvStars, b: "home brew", d: "Just now", t: text, mine: true }] as Review[]).concat(state.myReviews[state.pid] || []);
    state.points += 50;
    setState({ rvStars: 0, rvText: "", rvName: "", rvErr: "", rvMsg: "Thanks. Your review is up, and 50 points are yours." });
});
onFieldInput("data-rfield", (input, reviewKey) => {
    state[reviewKey as ReviewFieldKey] = input.value;
});
function coffeeRecipe(id: CoffeeId) {
    const recipe = COFFEE_EXTRAS[id].rec;
    const steps = recipe.steps || brewSteps(COFFEE_EXTRAS[id].mkey, recipe.water, recipe.dose);
    const target = recipe.steps ? 30 : BREW_METHODS[COFFEE_EXTRAS[id].mkey].target;
    return { r: recipe, steps: steps, target: target };
}
function recipeCard(id: CoffeeId) {
    const plan = coffeeRecipe(id);
    const recipe = plan.r;
    const tile = (label: string, value: string) => '<div style="display:flex;flex-direction:column;gap:2px;padding:12px 14px;border-radius:16px;background:oklch(95.55% 0.0099 87.47 / .08)"><span class="mono muted">' + label + '</span><span style="font-weight:650;font-size:18px">' + value + "</span></div>";
    const stepsHtml = plan.steps.map((step: BrewStep) => '<li style="display:flex;gap:14px;padding:9px 0;border-top:1px solid oklch(95.55% 0.0099 87.47 / .18)"><span class="mono" style="letter-spacing:0;width:3em;flex:none;font-variant-numeric:tabular-nums">' + clock(step[0]) + "</span><span>" + step[1] + "</span></li>").join("") + '<li style="display:flex;gap:14px;padding:9px 0;border-top:1px solid oklch(95.55% 0.0099 87.47 / .18)"><span class="mono" style="letter-spacing:0;width:3em;flex:none">' + clock(plan.target) + "</span><span>Done</span></li>";
    const isEspresso = !!recipe.steps;
    return '<div class="card dark" style="background:var(--cd,var(--espresso));padding:28px;display:flex;flex-direction:column;gap:16px;border:0"><span class="mono muted">Our recipe for this coffee</span><h2 style="margin:0;font-size:44px;font-weight:700;letter-spacing:-.045em;line-height:1">' + recipe.method + '</h2><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">' + tile("Coffee", recipe.dose + " g") + tile(isEspresso ? "Yield" : "Water", recipe.water + " g") + tile("Ratio", "1:" + recipe.ratio) + tile("Water temp", recipe.temp) + '<div style="grid-column:1/-1">' + tile("Grind", recipe.grind) + '</div></div><ol style="margin:0;padding:0;list-style:none;font-size:15px">' + stepsHtml + '</ol><button type="button" class="btn btn-light" data-act="brewthis" data-id="' + id + '" style="margin-top:auto;align-self:flex-start;min-height:48px;padding:0 22px;font-size:15px">' + (isEspresso ? "No machine? Time a French press" : "Brew this with the timer") + "</button></div>";
}
function reviewsBlock(id: CoffeeId) {
    const reviews = reviewsFor(id);
    const summary = ratingSummary(id);
    const bars = [5, 4, 3, 2, 1].map((stars) => {
        const count = reviews.filter((review) => review.s === stars).length;
        const percent = Math.round(count / reviews.length * 100);
        return '<span class="mono muted" style="letter-spacing:0">' + stars + '\u2605</span><span aria-hidden="true" style="height:8px;border-radius:8px;background:var(--track)"><span style="display:block;height:100%;border-radius:8px;width:' + percent + '%;background:var(--ink)"></span></span>';
    }).join("");
    const list = reviews.map((review) => '<li class="card" style="padding:22px;display:flex;flex-direction:column;gap:10px"><span style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span><span class="sr">' + review.s + " out of 5 stars. </span>" + starRow(review.s) + '</span><span class="mono muted" style="letter-spacing:0;text-transform:none;font-size:13px">' + review.d + '</span></span><p class="serif" style="margin:0;font-size:21px;line-height:1.25">&ldquo;' + escapeHtml(review.t) + '&rdquo;</p><span style="font-size:14px"><strong>' + escapeHtml(review.n) + '</strong><span class="muted"> \xB7 brewed as ' + escapeHtml(review.b) + (review.mine ? " \xB7 your review" : "") + "</span></span></li>").join("");
    let starsHtml = "";
    for (let star = 1;star <= 5;star++) {
        starsHtml += '<button type="button" class="star" data-act="rvstar" data-val="' + star + '" aria-label="' + star + " star" + (star > 1 ? "s" : "") + '" aria-pressed="' + (state.rvStars === star) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="' + (star <= state.rvStars ? ACCENT : "none") + '" stroke="' + (star <= state.rvStars ? ACCENT : "currentColor") + '" stroke-width="1.6" stroke-linejoin="round"/></svg></button>';
    }
    return '<section id="reviews" aria-labelledby="rv-title" style="display:flex;flex-direction:column;gap:24px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px"><h2 id="rv-title" class="h2" style="font-size:clamp(32px,4vw,52px)">What people <span class="serif">taste.</span></h2><span class="mono muted" style="letter-spacing:.02em;text-transform:none;font-size:13px">Sample reviews written for this concept brand</span></div><div class="rv-grid"><div class="card" style="padding:26px;display:flex;flex-direction:column;gap:16px;align-self:start"><span style="display:flex;align-items:baseline;gap:12px"><span style="font-size:64px;font-weight:700;letter-spacing:-.05em;line-height:1">' + summary.avg.toFixed(1) + '</span><span class="muted">out of 5</span></span>' + starRow(summary.avg, 22) + '<span class="muted" style="font-size:14px">Based on ' + summary.n + ' ratings</span><div style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px 12px">' + bars + '</div><form data-form="review" novalidate style="display:flex;flex-direction:column;gap:12px;padding-top:16px;border-top:1px solid var(--rule)"><h3 class="h3" style="font-size:22px">Write a review</h3><div role="group" aria-label="Your rating" style="display:flex;flex-wrap:wrap">' + starsHtml + '</div><div class="field"><label for="rv-name">Your name</label><input id="rv-name" data-rfield="rvName" maxlength="30" value="' + escapeHtml(state.rvName) + '" autocomplete="given-name"></div><div class="field"><label for="rv-text">How did it taste?</label><textarea id="rv-text" data-rfield="rvText" maxlength="240">' + escapeHtml(state.rvText) + '</textarea></div><p aria-live="polite" style="margin:0;min-height:22px;font-size:14px;font-weight:600;color:' + (state.rvErr ? "var(--danger)" : "var(--success)") + '">' + escapeHtml(state.rvErr || state.rvMsg) + '</p><button type="submit" class="btn btn-ink">Post review, +50 points</button></form></div><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">' + list + "</ul></div></section>";
}

// ---------------------------------------------------------------------------
// 3D bag
// ---------------------------------------------------------------------------
function productViewer(id: CoffeeId) {
    const coffee = COFFEES[id];
    const extras = COFFEE_EXTRAS[id];
    const sizeLabel = state.pSize === "1000" ? "1 kg" : "250 g";
    const thumbs = '<div class="pv-thumbs" role="group" aria-label="Choose a view"><button type="button" class="pv-thumb" data-act="pview" data-val="photo" aria-pressed="' + (state.pView === "photo") + '"><span class="pv-mini art a' + coffee.art.slice(1) + '" aria-hidden="true"></span><span>Photo</span></button><button type="button" class="pv-thumb" data-act="pview" data-val="bag" aria-pressed="' + (state.pView !== "photo") + '" style="' + coffeeVars(id) + '"><span class="pv-mini b3-studio" aria-hidden="true"><span class="pv-minibag"></span></span><span>3D bag</span></button></div>';
    return state.pView === "photo" ? '<div class="art a' + coffee.art.slice(1) + ' b3-wrap" role="img" aria-label="Photo for ' + coffee.name + '"></div>' + thumbs : '<div class="b3-wrap b3-studio" style="' + coffeeVars(id) + '"><div class="b3-scene" data-bag3d="1" tabindex="0" role="img" aria-roledescription="3D model" aria-label="3D bag of ' + coffee.name + '. Drag it, or use the left and right arrow keys, to turn it." style="touch-action:pan-y"><div class="b3-wob' + (bagView.idle && !reducedMotion() ? " idle" : "") + '"><div class="b3" style="transform:rotateX(-9deg) rotateY(' + bagView.angle + 'deg)"><div class="b3f b3-front"><div class="b3-seal"></div><div class="b3-body"><span class="b3-logo">Halden</span><span class="art a' + coffee.art.slice(1) + ' b3-photo"></span><span class="b3-name">' + coffee.name + '</span><span class="mono b3-meta">' + coffee.alt + " / " + sizeLabel + '</span></div></div><div class="b3f b3-back"><div class="b3-seal"></div><div class="b3-body" style="gap:10px"><span class="mono b3-meta">Roasted in small batches</span><span class="b3-copy">' + coffee.notes + '.</span><span class="mono b3-meta">' + coffee.origin + "<br>" + coffee.process + '</span><span class="b3-code"><span class="mono b3-meta">Batch</span><strong>' + extras.code + '</strong></span><span class="mono b3-meta">Look it up at Find my roast</span></div></div><div class="b3f b3-right"><span>HALDEN \xB7 ' + coffee.no.toUpperCase() + '</span></div><div class="b3f b3-left"><span>COFFEE ROASTERS</span></div><div class="b3f b3-top"></div><div class="b3f b3-bottom"></div></div></div><div class="b3-gl" data-own="1" aria-hidden="true"></div></div>' + (bagView.idle ? '<span class="glass b3-hint" aria-hidden="true">Drag to turn</span>' : "") + (arAvailable() ? '<button type="button" class="glass b3-ar" data-act="bagar">View on your table</button>' : "") + "</div>" + thumbs;
}
function rotateBag(angle: number, animate: boolean) {
    bagView.angle = angle;
    bagView.idle = false;
    turnBag3d(angle, animate);
    const bag = document.querySelector<HTMLElement>(".b3");
    const wobble = document.querySelector<HTMLElement>(".b3-wob");
    if (wobble) {
        wobble.classList.remove("idle");
    }
    const hint = document.querySelector<HTMLElement>(".b3-hint");
    if (hint) {
        hint.classList.add("gone");
    }
    if (bag) {
        bag.style.transition = animate ? "transform .7s cubic-bezier(.2,.8,.2,1)" : "none";
        bag.style.transform = "rotateX(-9deg) rotateY(" + angle + "deg)";
    }
}
let bagDrag: { x: number; start: number; id: number } | null = null;
document.addEventListener("pointerdown", (event) => {
    const element = event.target as HTMLInputElement;
    const scene = element.closest && element.closest("[data-bag3d]");
    if (scene) {
        bagDrag = { x: event.clientX, start: bagView.angle, id: event.pointerId };
        try {
            scene.setPointerCapture(event.pointerId);
        }
        catch {
        }
    }
});
document.addEventListener("pointermove", (event) => {
    if (!(!bagDrag || event.pointerId !== bagDrag.id)) {
        rotateBag(bagDrag.start + (event.clientX - bagDrag.x) * 0.6, false);
    }
});
function endBagDrag() {
    bagDrag = null;
}
document.addEventListener("pointerup", endBagDrag);
document.addEventListener("pointercancel", endBagDrag);
document.addEventListener("keydown", (event) => {
    const element = event.target as HTMLInputElement;
    if (!(!element.getAttribute || !element.getAttribute("data-bag3d"))) {
        if (event.key === "ArrowLeft") {
            event.preventDefault();
            rotateBag(bagView.angle - 30, true);
        }
        if (event.key === "ArrowRight") {
            event.preventDefault();
            rotateBag(bagView.angle + 30, true);
        }
    }
});

// The WebGL bag follows every render of the product page, and its code is warmed when
// the visitor reaches for the 3D view's button.
/** Delivery and returns, in words: the same promise the page's structured data gives search engines. */
function deliveryPanel(): string {
    return '<details class="card dr-panel"><summary class="h3">Delivery and returns</summary><dl class="dr-list"><div><dt>Roasting</dt><dd>Roasted on ' + nextRoastDayLabel() + ' and sent within 2 days.</dd></div><div><dt>UK delivery</dt><dd>$4, or free on orders over $40 and on every subscription. Arrives 2 to 4 working days after it is sent; express next working day for $9.</dd></div><div><dt>Elsewhere</dt><dd>Germany, France, the Netherlands, the US and Canada, priced at checkout.</dd></div><div><dt>Returns</dt><dd>Send back any unopened bag within 30 days with the free returns label in the box, for a full refund. If a bag arrives damaged or tastes wrong, tell us and we replace it; no need to send it back.</dd></div></dl></details>';
}

/** A short link to the people who grew this coffee. */
function growerLink(id: CoffeeId): string {
    const lines: Record<CoffeeId, string> = { c1: 'Six hundred farmers, one washing station.', c2: 'Eleven farms, one patio.', c3: 'A factory owned by its farmers.', c4: 'Third generation on the same hill.' };
    return '<a class="card grower-link" href="' + href('growers') + '#grower-' + id + '" data-act="go" data-val="growers#grower-' + id + '"><span class="mono muted">Who grew it</span><strong>' + lines[id] + '</strong><span class="grower-link-go">Meet the growers</span></a>';
}

// Picks for you: count this visit, if the visitor turned picks on.
onRendered(noteRoute);
onRendered(() => {
    if (state.route === "product") {
        syncBag3d(state.pid, state.pSize === "1000" ? "1 kg" : "250 g", bagView.angle, bagView.idle);
    }
    else {
        syncBag3d(state.pid, "", 0, false);
    }
});
for (const type of ["pointerover", "focusin"]) {
    document.addEventListener(type, (event) => {
        if (event.target instanceof Element && event.target.closest('[data-act="pview"][data-val="bag"]')) {
            warmBag3d();
        }
    }, { passive: true });
}

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { product: productPage };
