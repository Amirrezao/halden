/** Bag, three-step demo checkout and order confirmation. */
import { cartSummary, changeQty } from '../core/cart.ts';
import { COFFEES, nextRoastDayLabel } from '../core/catalogue.ts';
import { batchFor } from '../core/batches.ts';
import { keepFieldValue, onFieldChange, onFieldInput, onFormSubmit, registerActions } from '../core/events.ts';
import { escapeHtml, money } from '../core/format.ts';
import { navigate } from '../core/navigation.ts';
import { onRendered, render } from '../core/render.ts';
import { href } from '../core/routing.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import { runTransition } from '../core/transitions.ts';
import type { CheckoutForm, Route } from '../core/types.ts';

// ---------------------------------------------------------------------------
// Empty bag
// ---------------------------------------------------------------------------
function emptyBag() {
    const items = ["c1", "c4"].map((id) => {
        const coffee = COFFEES[id];
        return '<li style="display:flex;flex-direction:column;gap:10px;background:var(--surface-raised);border-radius:22px;padding:10px"><a class="tile" href="' + href("product", id) + '" data-act="open" data-id="' + id + '" aria-label="View ' + coffee.name + '" style="border-radius:16px;overflow:hidden"><span class="art a' + coffee.art.slice(1) + '" style="display:block;aspect-ratio:4/3;border-radius:16px"></span></a><div style="padding:0 8px;display:flex;flex-direction:column;gap:4px"><strong style="font-size:20px;letter-spacing:-.02em">' + coffee.name + '</strong><span class="serif" style="font-size:17px;line-height:1.2">' + coffee.notes + '</span></div><button type="button" class="btn btn-acc" data-act="quickadd" data-id="' + id + '" aria-label="Add ' + coffee.name + ' to bag" style="background:' + ACCENT + ';min-height:46px;font-size:15px">Add, ' + money(coffee.price) + "</button></li>";
    }).join("");
    return '<div class="card" style="padding:clamp(28px,5vw,56px);display:flex;flex-wrap:wrap;align-items:center;gap:32px 48px"><div style="flex:1 1 320px;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:18px"><svg aria-hidden="true" width="72" height="72" viewBox="0 0 72 72" fill="none" stroke="#15110E" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 30h36v14a16 16 0 0 1-16 16h-4a16 16 0 0 1-16-16Z"></path><path d="M50 34h4a7 7 0 0 1 0 14h-5"></path><path d="M26 12c-3 4 3 6 0 10M36 10c-3 4 3 6 0 10" stroke="' + ACCENT + '"></path></svg><p class="serif" style="margin:0;font-size:clamp(30px,3.2vw,44px);line-height:1.1">Nothing in here yet.</p><p class="muted" style="margin:0;max-width:28em">Two easy places to start. Or answer two quick questions and we will pick a coffee for you.</p><div style="display:flex;flex-wrap:wrap;gap:10px"><button type="button" class="btn btn-ink" data-act="shop">Browse the coffees</button><button type="button" class="btn btn-ghost" data-act="match">Find my match</button></div></div><ul aria-label="Suggested coffees" style="flex:1.2 1 360px;min-width:0;margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px">' + items + "</ul></div>";
}

// ---------------------------------------------------------------------------
// Bag and checkout pages
// ---------------------------------------------------------------------------
export function bagPage() {
    const summary = cartSummary();
    const heading = '<div style="display:flex;flex-direction:column;gap:12px"><p class="mono muted" style="margin:0">Step 1 of 3</p><h1 class="h1" tabindex="-1" style="font-size:clamp(48px,7vw,104px)">Your <span class="serif">bag.</span></h1></div>';
    if (summary.count === 0) {
        return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:32px">' + heading + emptyBag() + "</main>";
    }
    const freeThreshold = 40;
    const freeShipping = summary.hasSub || summary.subtotalN >= freeThreshold;
    const shipping = freeShipping ? 0 : 4;
    const shippingLabel = shipping === 0 ? "Free" : money(shipping);
    const total = summary.subtotalN + shipping;
    const progressText = freeShipping ? "You have free standard delivery." : money(freeThreshold - summary.subtotalN) + " away from free delivery.";
    const progress = (freeShipping ? 100 : Math.round(summary.subtotalN / freeThreshold * 100)) + "%";
    const lines = summary.lines.map((line) => '<li class="card bag-line" data-key="' + line.key + '" style="padding:14px;display:flex;flex-wrap:wrap;align-items:center;gap:14px 20px"><span aria-hidden="true" class="art a' + line.art.slice(1) + '" style="width:96px;height:96px;border-radius:18px;flex:none"></span><span style="flex:1 1 180px;min-width:0;display:flex;flex-direction:column;gap:4px"><strong style="font-size:22px;letter-spacing:-.02em;line-height:1.1">' + line.name + '</strong><span class="muted" style="font-size:15px">' + line.meta + '</span><span class="muted" style="font-size:15px">' + line.unit + " each</span>" + (line.note ? '<span class="serif" style="font-size:17px;line-height:1.25">\u201C' + line.note + "\u201D</span>" : "") + '</span><span style="display:inline-flex;align-items:center;gap:10px"><button type="button" class="step-btn" data-act="lineminus" data-key="' + line.key + '" aria-label="Remove one ' + line.name + '">&minus;</button><span style="min-width:1.3em;text-align:center;font-weight:700;font-size:18px;font-variant-numeric:tabular-nums">' + line.qty + '</span><button type="button" class="step-btn" data-act="lineplus" data-key="' + line.key + '" aria-label="Add one ' + line.name + '">+</button></span><span style="min-width:4.2em;text-align:right;font-weight:700;font-size:22px;letter-spacing:-.02em;font-variant-numeric:tabular-nums">' + line.total + '</span><button type="button" class="linkbtn muted" data-act="lineremove" data-key="' + line.key + '" aria-label="Remove ' + line.name + ' from bag" style="font-size:14px;padding:14px 6px">Remove</button></li>').join("");
    return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:32px">' + heading + '<div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:24px 32px"><ul style="flex:1.6 1 460px;min-width:0;margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">' + lines + '</ul><aside class="card sticky-aside" aria-label="Summary" style="flex:1 1 320px;min-width:0;padding:26px;display:flex;flex-direction:column;gap:16px"><h2 class="h3">Summary</h2><div style="display:flex;flex-direction:column;gap:8px"><div style="height:8px;border-radius:8px;background:var(--track);overflow:hidden"><div class="bar-fill" style="height:100%;border-radius:8px;width:' + progress + ";background:" + ACCENT + ';transition:width .4s cubic-bezier(.2,.8,.2,1)"></div></div><span class="muted" style="font-size:14px">' + progressText + '</span></div><dl style="margin:0;display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;gap:12px"><dt class="muted">Subtotal</dt><dd style="margin:0;font-weight:600">' + money(summary.subtotalN) + '</dd></div><div style="display:flex;justify-content:space-between;gap:12px"><dt class="muted">Delivery</dt><dd style="margin:0;font-weight:600">' + shippingLabel + '</dd></div><div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid var(--rule-strong)"><dt style="font-weight:700">Total</dt><dd style="margin:0;font-weight:700;font-size:40px;letter-spacing:-.04em;line-height:1">' + money(total) + '</dd></div></dl><button type="button" class="btn btn-acc" data-act="checkout" style="background:' + ACCENT + ';min-height:60px;font-size:18px">Checkout</button><button type="button" class="linkbtn" data-act="shop" style="align-self:center">Keep shopping</button></aside></div></main>';
}
export function checkoutPage() {
    const summary = cartSummary();
    const header = '<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px 40px"><h1 class="h1" style="font-size:clamp(48px,7vw,104px)">Check<span class="serif">out.</span></h1><ol aria-label="Checkout steps" style="margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px">' + [1, 2, 3].map((step) => {
        const labels = { 1: "1. Details", 2: "2. Delivery", 3: "3. Payment" };
        return '<li><button type="button" class="chip" aria-pressed="' + (state.step === step) + '" data-act="gostep" data-val="' + step + '" ' + (step > state.step ? "disabled" : "") + ">" + labels[step as 1 | 2 | 3] + "</button></li>";
    }).join("") + '</ol></div><p role="note" style="margin:0;padding:14px 18px;border-radius:16px;background:var(--espresso);color:var(--paper);font-size:15px">Demo checkout for a concept brand. Nothing you type is sent or stored, and no payment is taken. Please use the test card, not a real one.</p>';
    if (summary.count === 0) {
        return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:28px">' + header + '<div class="card" style="padding:clamp(28px,5vw,56px);display:flex;flex-direction:column;align-items:flex-start;gap:18px"><p class="serif" style="margin:0;font-size:clamp(28px,3vw,40px);line-height:1.15">Your bag is empty, so there is nothing to pay for yet.</p><button type="button" class="btn btn-ink" data-act="shop">Browse the coffees</button></div></main>';
    }
    const freeThreshold = 40;
    const freeShipping = summary.hasSub || summary.subtotalN >= freeThreshold;
    const shipping = state.ship === "express" ? 9 : freeShipping ? 0 : 4;
    const shippingLabel = shipping === 0 ? "Free" : money(shipping);
    const total = summary.subtotalN + shipping;
    const form = state.f;
    const detailsStep = '<form data-form="co-details" novalidate class="co-form" toolname="enter_delivery_details" tooldescription="Fills in the shopper\u2019s email address and delivery address at Halden checkout, then moves on to choosing delivery. Payment is a separate step that the shopper completes themselves.">' + errorSummary(DETAIL_FIELDS) + '<h2 class="h3">Your details</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:16px">' + formField("email", "Email", "email", form.email, "you@example.com", "grid-column:1/-1") + formField("first", "First name", "text", form.first, "") + formField("last", "Last name", "text", form.last, "") + formField("address", "Address", "text", form.address, "Street and house number", "grid-column:1/-1") + formField("city", "City", "text", form.city, "") + formField("post", "Postcode", "text", form.post, "", "", "For example SW1A 1AA") + '<div class="field" style="grid-column:1/-1"><label for="f-country">Country</label><select id="f-country" name="country" data-field="country" autocomplete="country-name">' + ["United Kingdom", "Germany", "France", "Netherlands", "United States", "Canada"].map((country) => '<option value="' + country + '" ' + (form.country === country ? "selected" : "") + ">" + country + "</option>").join("") + '</select></div></div><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px"><button type="button" class="linkbtn" data-act="cart">Back to bag</button><button type="submit" class="btn btn-ink" style="min-height:58px">Continue to delivery</button></div></form>';
    const shipOptions = [{ id: "standard", label: "Standard", desc: "2 to 4 working days after roasting", price: freeShipping ? "Free" : "$4" }, { id: "express", label: "Express", desc: "Next working day after roasting", price: "$9" }];
    const deliveryStep = '<h2 class="h3">Delivery</h2><p class="muted" style="margin:0">Your coffee is roasted on <strong style="color:var(--ink)">' + nextRoastDayLabel() + "</strong> and sent to " + (form.city || "your address") + (form.country ? ", " + form.country : "") + '.</p><div role="group" aria-label="Delivery speed" style="display:flex;flex-direction:column;gap:12px">' + shipOptions.map((option) => {
        const isSelected = state.ship === option.id;
        return '<button type="button" aria-pressed="' + isSelected + '" data-act="ship" data-val="' + option.id + '" style="text-align:left;padding:18px 20px;border-radius:20px;background:var(--surface-raised);border:2px solid ' + (isSelected ? "var(--espresso)" : "oklch(18.14% 0.0090 59.04 / .15)") + ';display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 20px"><span style="display:flex;align-items:center;gap:14px"><span aria-hidden="true" style="width:22px;height:22px;border-radius:50%;border:2px solid var(--espresso);background:radial-gradient(circle,' + (isSelected ? "var(--espresso)" : "transparent") + ' 0 45%,transparent 50%)"></span><span style="display:flex;flex-direction:column"><strong style="font-size:18px">' + option.label + '</strong><span class="muted" style="font-size:15px">' + option.desc + '</span></span></span><strong style="font-size:18px">' + option.price + "</strong></button>";
    }).join("") + '</div><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-top:8px"><button type="button" class="linkbtn" data-act="back1">Back to details</button><button type="button" class="btn btn-ink" data-act="next2" style="min-height:58px">Continue to payment</button></div>';
    const digits = (form.cnum || "").replace(/\D/g, "");
    const maskedNumber = (digits + "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
    const paymentStep = '<form data-form="co-pay" novalidate class="co-form">' + errorSummary(CARD_FIELDS) + '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px"><h2 class="h3">Payment</h2><button type="button" class="btn btn-ghost" data-act="filltest" style="min-height:44px;padding:0 18px;font-size:14px">Fill in the test card</button></div><div style="display:flex;flex-wrap:wrap;gap:24px"><div aria-hidden="true" class="art a0" style="flex:1 1 280px;max-width:380px;aspect-ratio:1.586/1;border-radius:22px;color:var(--paper);padding:22px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 30px 50px -28px oklch(18.14% 0.0090 59.04 / .7)"><div style="position:absolute;z-index:-1;width:46%;aspect-ratio:1/1;right:-12%;top:-22%;border-radius:50%;background:' + ACCENT + '"></div><span style="display:flex;justify-content:space-between;align-items:center"><span style="font-weight:800;letter-spacing:-.05em;font-size:20px">Halden</span><span class="mono">Test card</span></span><span class="mono" style="font-size:clamp(15px,2vw,20px);letter-spacing:.12em">' + maskedNumber + '</span><span style="display:flex;justify-content:space-between;gap:12px"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="mono" style="font-size:10px;color:var(--stone-300)">Name</span><span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (form.cname || "Your name") + '</span></span><span style="display:flex;flex-direction:column;gap:2px"><span class="mono" style="font-size:10px;color:var(--stone-300)">Expires</span><span style="font-weight:600">' + (form.cexp || "MM/YY") + '</span></span></span></div><div style="flex:1.2 1 300px;min-width:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-content:start">' + formField("cname", "Name on card", "text", form.cname, "", "grid-column:1/-1") + formField("cnum", "Card number", "text", form.cnum, "0000 0000 0000 0000", "grid-column:1/-1;font-family:var(--font-mono)") + formField("cexp", "Expiry", "text", form.cexp, "MM/YY", "font-family:var(--font-mono)") + formField("cvc", "Security code", "text", form.cvc, "", "font-family:var(--font-mono)", "The last 3 digits on the back") + '</div></div><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px"><button type="button" class="linkbtn" data-act="back2">Back to delivery</button><button type="submit" class="btn btn-acc" style="background:' + ACCENT + ';min-height:60px;font-size:18px">Pay ' + money(total) + "</button></div></form>";
    const orderLines = summary.lines.map((line) => '<li style="display:flex;align-items:center;gap:14px"><span aria-hidden="true" class="art a' + line.art.slice(1) + '" style="width:56px;height:56px;border-radius:14px;flex:none"></span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><strong style="line-height:1.2">' + line.name + " \xD7 " + line.qty + '</strong><span class="muted" style="font-size:14px">' + line.meta + "</span></span><strong>" + line.total + "</strong></li>").join("");
    return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:28px">' + header + '<div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:24px 32px"><div class="card" style="flex:1.6 1 460px;min-width:0;padding:clamp(20px,3vw,36px);display:flex;flex-direction:column;gap:22px">' + (state.step === 1 ? detailsStep : state.step === 2 ? deliveryStep : paymentStep) + '</div><aside class="card sticky-aside" aria-label="Order summary" style="flex:1 1 320px;min-width:0;padding:26px;display:flex;flex-direction:column;gap:16px"><h2 class="h3">Your order</h2><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">' + orderLines + '</ul><dl style="margin:0;padding-top:14px;border-top:1px solid var(--rule-strong);display:flex;flex-direction:column;gap:10px"><div style="display:flex;justify-content:space-between;gap:12px"><dt class="muted">Subtotal</dt><dd style="margin:0;font-weight:600">' + money(summary.subtotalN) + '</dd></div><div style="display:flex;justify-content:space-between;gap:12px"><dt class="muted">Delivery</dt><dd style="margin:0;font-weight:600">' + shippingLabel + '</dd></div><div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid var(--rule-strong)"><dt style="font-weight:700">Total</dt><dd style="margin:0;font-weight:700;font-size:40px;letter-spacing:-.04em;line-height:1">' + money(total) + "</dd></div></dl></aside></div></main>";
}
/** What the browser should offer to fill in, and which keyboard phones should show. */
const AUTOFILL: Record<string, string> = { email: 'autocomplete="email" inputmode="email" spellcheck="false"', first: 'autocomplete="given-name"', last: 'autocomplete="family-name"', address: 'autocomplete="address-line1"', city: 'autocomplete="address-level2"', post: 'autocomplete="postal-code" autocapitalize="characters"', cname: 'autocomplete="cc-name"', cnum: 'autocomplete="cc-number" inputmode="numeric"', cexp: 'autocomplete="cc-exp" inputmode="numeric"', cvc: 'autocomplete="cc-csc" inputmode="numeric"' };
/** A labelled field; with an error, the message sits between label and input and is tied to it. */
function formField(field: string, label: string, type: string, value: string, placeholder: string, style?: string, hint?: string) {
    const error = state.errs[field];
    const described = [hint ? 'f-' + field + '-hint' : '', error ? 'f-' + field + '-err' : ''].filter(Boolean).join(' ');
    return '<div class="field' + (error ? ' field-error' : '') + '"' + (style && style.indexOf("grid-column") >= 0 ? ' style="' + style.match(/grid-column:[^;]+/)![0] + '"' : "") + '><label for="f-' + field + '">' + label + '</label>' + (hint ? '<p class="field-hint" id="f-' + field + '-hint">' + hint + '</p>' : '') + (error ? '<p class="field-err" id="f-' + field + '-err"><span class="sr">Error: </span>' + escapeHtml(error) + '</p>' : '') + '<input id="f-' + field + '" name="' + field + '" data-field="' + field + '" type="' + type + '" value="' + escapeHtml(value) + '"' + (placeholder ? ' placeholder="' + escapeHtml(placeholder) + '"' : '') + ' ' + (AUTOFILL[field] || '') + (described ? ' aria-describedby="' + described + '"' : '') + (error ? ' aria-invalid="true"' : '') + (style ? ' style="' + style.replace(/grid-column:[^;]+;?/, "") + '"' : "") + "></div>";
}

/** Field order on each step, so the summary lists errors top to bottom. */
const DETAIL_FIELDS = ["email", "first", "last", "address", "city", "post"];
const CARD_FIELDS = ["cname", "cnum", "cexp", "cvc"];

/** GOV.UK-style error summary: a heading, then one link per problem that jumps to its field. */
function errorSummary(fields: string[]): string {
    const listed = fields.filter((f) => state.errs[f]);
    if (!listed.length) return "";
    return '<div class="err-sum" id="err-sum" tabindex="-1" role="alert" aria-labelledby="err-sum-t"><h2 id="err-sum-t" class="err-sum-t">There is a problem</h2><ul>' + listed.map((f) => '<li><a href="#f-' + f + '" data-act="errjump" data-val="' + f + '">' + escapeHtml(state.errs[f]) + "</a></li>").join("") + "</ul></div>";
}

export function detailErrors(form: CheckoutForm): Record<string, string> {
    const errs: Record<string, string> = {};
    const email = form.email.trim();
    if (!email) errs.email = "Enter your email address";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter an email address in the correct format, like name@example.com";
    if (!form.first.trim()) errs.first = "Enter your first name";
    if (!form.last.trim()) errs.last = "Enter your last name";
    if (!form.address.trim()) errs.address = "Enter the first line of your address";
    if (!form.city.trim()) errs.city = "Enter your town or city";
    if (!form.post.trim()) errs.post = "Enter your postcode";
    return errs;
}

export function cardErrors(form: CheckoutForm): Record<string, string> {
    const errs: Record<string, string> = {};
    const digits = (form.cnum || "").replace(/\D/g, "");
    if (!form.cname.trim()) errs.cname = "Enter the name on your card";
    if (!digits) errs.cnum = "Enter your card number";
    else if (digits.length !== 16) errs.cnum = "Card number must be 16 digits";
    const exp = (form.cexp || "").match(/^(\d\d)\/(\d\d)$/);
    if (!form.cexp) errs.cexp = "Enter the expiry date, like 12/30";
    else if (!exp || +exp[1] < 1 || +exp[1] > 12) errs.cexp = "Expiry date must be a real month and year, like 12/30";
    else {
        const now = new Date();
        const year = 2000 + +exp[2];
        if (year < now.getFullYear() || (year === now.getFullYear() && +exp[1] < now.getMonth() + 1)) errs.cexp = "Expiry date must be in the future";
    }
    if (!/^\d{3,4}$/.test(form.cvc || "")) errs.cvc = "Enter the 3 or 4 digit security code";
    return errs;
}

/** Show the errors and move focus to the summary, so it is read out first. */
function showErrors(errs: Record<string, string>): void {
    setState({ errs: errs, err: "" });
    requestAnimationFrame(() => {
        const sum = document.getElementById("err-sum");
        sum?.focus();
        sum?.scrollIntoView({ block: "center" });
    });
}

/** Change a bag line inside a view transition: a removed line fades out and the lines
    below close the gap. If the focused button went with it, focus moves to the bag heading. */
function changeLine(key: string, delta: number) {
    runTransition({
        types: ["bag"],
        update: () => {
            changeQty(key, delta);
            if (!document.activeElement || document.activeElement === document.body) {
                (document.querySelector<HTMLElement>("#main h1[tabindex]") || document.getElementById("main"))?.focus({ preventScroll: true });
            }
        },
    });
}

/** Move between checkout steps as pages: each step gets its own address and history
    entry, slides in the direction of travel and takes focus at the top. */
function goStep(step: number) {
    navigate("checkout", { step: step, err: "", errs: {} });
}

onFormSubmit("co-details", () => {
    const errs = detailErrors(state.f);
    if (Object.keys(errs).length) {
        showErrors(errs);
        return { ok: false, problems: Object.values(errs) };
    }
    goStep(2);
    return { ok: true, next: "Choose a delivery option, then the shopper pays on the next step." };
});
onFormSubmit("co-pay", () => {
    const errs = cardErrors(state.f);
    if (Object.keys(errs).length) showErrors(errs);
    else placeOrder();
});

// While errors are on screen, the page title starts with "Error: ", so it is the first thing read.
onRendered(() => {
    requestAnimationFrame(() => {
        const hasErrors = state.route === "checkout" && Object.keys(state.errs).length > 0;
        const marked = document.title.startsWith("Error: ");
        if (hasErrors && !marked) document.title = "Error: " + document.title;
        else if (!hasErrors && marked) document.title = document.title.slice(7);
    });
});

registerActions({
    lineminus: ({ key }) => {
        changeLine(key, -1);
    },
    lineplus: ({ key }) => {
        changeLine(key, 1);
    },
    lineremove: ({ key }) => {
        changeLine(key, -99);
    },
    gostep: ({ val }) => {
        const step = parseInt(val, 10);
        if (step < state.step) {
            goStep(step);
        }
    },
    ship: ({ val }) => {
        setState({ ship: val });
    },
    errjump: ({ event, val }) => {
        // Move to the field itself (not just scroll), and show its label above it.
        event.preventDefault();
        const input = document.getElementById("f-" + val);
        input?.focus();
        input?.closest(".field")?.scrollIntoView({ block: "center" });
    },
    back1: () => {
        goStep(1);
    },
    next2: () => {
        goStep(3);
    },
    back2: () => {
        goStep(2);
    },
    filltest: () => {
        const card = Object.assign({}, state.f, { cname: (state.f.first + " " + state.f.last).trim() || "Test Customer", cnum: "4242 4242 4242 4242", cexp: "12/30", cvc: "123" });
        setState({ f: card, errs: {} });
    },
});

onFieldInput("data-field", (input, fieldKey) => {
    let fieldValue = input.value;
    if (fieldKey === "cnum") {
        fieldValue = fieldValue.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
    }
    if (fieldKey === "cexp") {
        const digits = fieldValue.replace(/\D/g, "").slice(0, 4);
        fieldValue = digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
    }
    if (fieldKey === "cvc") {
        fieldValue = fieldValue.replace(/\D/g, "").slice(0, 4);
    }
    state.f[fieldKey as keyof CheckoutForm] = fieldValue;
    state.err = "";
    if (fieldKey === "cnum" || fieldKey === "cexp" || fieldKey === "cvc" || fieldKey === "cname") {
        const payBtn = document.querySelector<HTMLElement>('[data-act="pay"]');
        if (payBtn) {
            render();
        }
    }
    else {
        render();
    }
    const fieldInput = document.getElementById("f-" + fieldKey) as HTMLInputElement | null;
    if (fieldInput) {
        keepFieldValue(fieldInput, fieldValue);
    }
});
onFieldChange("data-field", (input, fieldKey) => {
    state.f[fieldKey as keyof CheckoutForm] = input.value;
    render();
});

// ---------------------------------------------------------------------------
// Order confirmation page
// ---------------------------------------------------------------------------
/** Each bag carries a batch code; the confirmation points to that batch's roast certificate. */
function certTeaser(lines: { id?: string }[]): string {
    const found = lines.map((line) => (line.id ? batchFor(line.id) : null)).find(Boolean);
    if (!found) return "";
    return '<div class="cert-teaser"><span class="mono muted">Your batch</span><p style="margin:0">Your ' + COFFEES[found[1].id].name + ' comes from batch <strong>' + found[0] + '</strong>. Every bag gets a roast certificate with its full story.</p><button type="button" class="btn btn-ghost" data-act="batchtry" data-val="' + found[0] + '">See the roast certificate</button></div>';
}

export function confirmationPage() {
    const order = state.order || { no: "", first: "", email: "", address: "", ship: "", total: "", lines: [] };
    const lines = (order.lines || []).map((line) => '<li style="display:flex;align-items:center;gap:14px"><span aria-hidden="true" class="art a' + line.art.slice(1) + '" style="width:56px;height:56px;border-radius:14px;flex:none"></span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><strong style="line-height:1.2">' + line.name + " \xD7 " + line.qty + '</strong><span class="muted" style="font-size:14px">' + line.meta + "</span></span><strong>" + line.total + "</strong></li>").join("");
    return '<main style="padding:16px clamp(10px,3vw,32px) clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:24px"><div class="art a0 dark" style="max-width:1320px;width:100%;margin:0 auto;border-radius:36px;padding:clamp(36px,6vw,84px) clamp(22px,5vw,72px);display:flex;flex-direction:column;gap:22px"><div aria-hidden="true" style="position:absolute;z-index:-1;width:26%;aspect-ratio:1/1;right:-5%;top:-12%;border-radius:50%;background:' + ACCENT + '"></div><span aria-hidden="true" style="width:64px;height:64px;border-radius:50%;background:var(--surface-paper);color:var(--ink);display:inline-flex;align-items:center;justify-content:center"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"></path></svg></span><p class="mono" style="margin:0">Order ' + order.no + " confirmed" + (order.pts ? " \xB7 +" + order.pts + " reward points" : "") + '</p><h1 class="h1">Thank you, ' + escapeHtml(order.first) + '. <span class="serif" style="display:block;font-size:.62em;line-height:1;margin-top:.12em">Your coffee is in the queue.</span></h1><p style="margin:0;max-width:34em;font-size:18px;color:var(--sand-400)">We roast it on ' + nextRoastDayLabel() + " and send it within 48 hours. A receipt would go to " + escapeHtml(order.email) + ' if this were a real shop.</p></div><div style="max-width:1320px;width:100%;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:20px"><div class="card" style="padding:28px;display:flex;flex-direction:column;gap:18px"><h2 class="h3">What happens next</h2><ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:14px"><li style="display:flex;gap:14px;align-items:center"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;background:' + ACCENT + ';flex:none"></span><span><strong>Order placed</strong><span class="muted"> \xB7 today</span></span></li><li style="display:flex;gap:14px;align-items:center"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;border:2px solid var(--espresso);flex:none"></span><span><strong>Roasting</strong><span class="muted"> \xB7 ' + nextRoastDayLabel() + '</span></span></li><li style="display:flex;gap:14px;align-items:center"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;border:2px solid var(--espresso);flex:none"></span><span><strong>Dispatched</strong><span class="muted"> \xB7 within 48 hours of roasting</span></span></li><li style="display:flex;gap:14px;align-items:center"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;border:2px solid var(--espresso);flex:none"></span><span><strong>Delivered</strong><span class="muted"> \xB7 ' + order.ship + '</span></span></li></ol><p class="muted" style="margin:auto 0 0;font-size:15px">Sending to ' + escapeHtml(order.address) + '.</p>' + certTeaser(order.lines || []) + '</div><div class="card" style="padding:28px;display:flex;flex-direction:column;gap:16px"><h2 class="h3">Your order</h2><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">' + lines + '</ul><div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding-top:14px;border-top:1px solid var(--rule-strong)"><span style="font-weight:700">Total, demo only</span><span style="font-weight:700;font-size:40px;letter-spacing:-.04em;line-height:1">' + order.total + '</span></div><div style="margin-top:auto;display:flex;flex-wrap:wrap;gap:10px"><button type="button" class="btn btn-ink" data-act="shop">Back to the shop</button>' + (order.hasSub ? '<button type="button" class="btn btn-ghost" data-act="account">Manage your subscription</button>' : "") + "</div></div></div></main>";
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------
/** Check the test card, build the order and move to the confirmation page. */
function placeOrder() {
    const form = state.f;
    const summary = cartSummary();
    const freeThreshold = 40;
    const freeShipping = summary.hasSub || summary.subtotalN >= freeThreshold;
    const shipping = state.ship === "express" ? 9 : freeShipping ? 0 : 4;
    const order = {
        no: "HL-" + (1e4 + Math.floor(Math.random() * 9e4)), first: form.first, email: form.email, address: form.address + ", " + form.city + " " + form.post + ", " + form.country, ship: state.ship === "express" ? "next working day after roasting" : "2 to 4 working days after roasting", total: money(summary.subtotalN + shipping), lines: summary.lines.map((line) => {
            return { id: line.id, name: line.name, art: line.art, qty: line.qty, meta: line.meta, total: line.total };
        }), hasSub: summary.hasSub, pts: Math.round(summary.subtotalN)
    };
    state.points += order.pts;
    const subLine = state.cart.filter((line) => line.sub)[0];
    if (subLine) {
        state.sub = { id: subLine.id, size: subLine.size, grind: subLine.grind, freq: 2, paused: false, skip: false, cups: state.sub.cups, cancelled: false };
    }
    state.cart = [];
    state.f = Object.assign({}, form, { cname: "", cnum: "", cexp: "", cvc: "" });
    navigate("confirm", { order: order, step: 1 });
}

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { cart: bagPage, checkout: checkoutPage, confirm: confirmationPage };
