/** Pieces shared by every page: header, footer, promo bar, quick view, chips, stars, notes and theme. */
import { cartSummary, unitPrice } from './cart.ts';
import { COFFEES, COFFEE_EXTRAS, COFFEE_IDS, stockBadge } from './catalogue.ts';
import { escapeHtml, money } from './format.ts';
import { moreContrast, reducedMotion, saveData } from './preferences.ts';
import { href } from './routing.ts';
import { ACCENT, state } from './state.ts';
import type { ChipOption, Coffee, CoffeeId, Route } from './types.ts';

// ---------------------------------------------------------------------------
// Shared UI pieces
// ---------------------------------------------------------------------------
export function chips(options: ChipOption[], action: string) {
    return options.map((option) => '<button type="button" class="chip" aria-pressed="' + option.on + '" data-act="' + action + '" data-val="' + escapeHtml(option.id) + '">' + escapeHtml(option.label) + "</button>").join("");
}
export function tileBadge(coffee: Coffee) {
    return '<span class="glass mono" style="position:absolute;left:14px;top:14px">' + coffee.no + " / " + coffee.alt + "</span>";
}
export function promoBar() {
    return state.promo ? '<div class="promo" role="region" aria-label="Announcement"><span>Free delivery over $40</span><span aria-hidden="true">\xB7</span><span>New: <strong>The Tasting Flight</strong><span class="promo-more">, four 150 g bags, gift-ready</span></span><button type="button" class="linkbtn" data-act="flight">See it</button><button type="button" class="promo-x" data-act="promoclose" aria-label="Dismiss announcement">&times;</button></div>' : "";
}
export function siteHeader() {
    const ariaCurrent = (route: Route) => state.route === route ? "page" : "false";
    const shopCurrent = state.route === "shop" || state.route === "product" ? "page" : "false";
    const bag = cartSummary();
    return '<header class="site-header" style="position:sticky;top:0;z-index:50;padding:12px clamp(10px,3vw,32px) 0"><div style="max-width:1320px;margin:0 auto;padding:8px 8px 8px 22px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 20px;background:var(--header-bg);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);border:1px solid var(--rule);border-radius:32px;box-shadow:0 18px 40px -28px oklch(18.14% 0.0090 59.04 / .5)"><a href="' + href("home") + '" data-act="home" aria-label="Halden, home" style="color:inherit;text-decoration:none;padding:8px 0;display:inline-flex;align-items:center;gap:10px;font-weight:800;font-size:24px;letter-spacing:-.05em"><span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;background:' + ACCENT + '"></span>Halden</a><nav aria-label="Main" style="display:flex;flex-wrap:wrap;align-items:center;gap:2px"><a class="navlink" href="' + href("home") + '" aria-current="' + ariaCurrent("home") + '" data-act="home">Home</a><a class="navlink" href="' + href("shop") + '" aria-current="' + shopCurrent + '" data-act="shop">Shop</a><a class="navlink" href="' + href("brew") + '" aria-current="' + ariaCurrent("brew") + '" data-act="brew">Brew guide</a><a class="navlink" href="' + href("about") + '" aria-current="' + ariaCurrent("about") + '" data-act="about">About</a></nav><div style="display:flex;align-items:center;gap:6px">' + themeButton() + '<button type="button" class="navlink icon-btn" data-act="account" aria-label="Your subscription" aria-current="' + ariaCurrent("account") + '"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"></path></svg></button><button type="button" id="bagbtn" class="btn btn-ink" data-act="cart" style="min-height:46px;padding:0 8px 0 20px;font-size:15px">Bag<span id="bagcount" class="mono" style="letter-spacing:0;font-size:13px;background:' + ACCENT + ';color:var(--white);border-radius:999px;min-width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;padding:0 8px">' + bag.count + "</span></button></div></div></header>";
}
export function siteFooter() {
    return '<footer class="dark" style="border-radius:36px 36px 0 0"><div class="wrap" style="padding-top:clamp(48px,6vw,88px);padding-bottom:32px;display:flex;flex-direction:column;gap:44px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:32px 64px"><p class="serif" style="margin:0;flex:1 1 320px;max-width:16em;font-size:clamp(28px,3vw,40px);line-height:1.1">Light roasts for people who like to taste where coffee comes from.</p><nav aria-label="Footer" style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px"><a class="chip" href="' + href("home") + '" data-act="home">Home</a><a class="chip" href="' + href("shop") + '" data-act="shop">Shop</a><a class="chip" href="' + href("brew") + '" data-act="brew">Brew guide</a><a class="chip" href="' + href("about") + '" data-act="about">About</a><a class="chip" href="' + href("account") + '" data-act="account">Subscription</a><a class="chip" href="' + href("roast") + '" data-act="roast">Find my roast</a><a class="chip" href="' + href("growers") + '" data-act="go" data-val="growers">Growers</a><a class="chip" href="' + href("glossary") + '" data-act="go" data-val="glossary">Glossary</a><a class="chip" href="' + href("article") + '" data-act="go" data-val="article">Journal</a><a class="chip" href="' + href("making") + '" data-act="go" data-val="making">How it was made</a><a class="chip" href="' + href("cart") + '" data-act="cart">Bag</a></nav></div><nav aria-label="Our coffees" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px"><span class="mono" style="color:var(--stone-300)">Our coffees</span>' + COFFEE_IDS.map((id) => '<a href="' + href("product", id) + '" data-act="open" data-id="' + id + '" style="color:var(--paper);text-decoration:underline;text-underline-offset:4px;font-weight:600">' + COFFEES[id].name + "</a>").join("") + '</nav><div aria-hidden="true" style="font-weight:800;font-size:clamp(72px,24vw,360px);line-height:.78;letter-spacing:-.07em;white-space:nowrap;pointer-events:none">Halden</div><div class="mono" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 32px;padding-top:22px;border-top:1px solid oklch(95.55% 0.0099 87.47 / .3);letter-spacing:.04em;text-transform:none;font-size:13px;color:var(--sand-400)"><span>Halden Coffee Roasters is a concept brand.</span>' + displaySwitches() + '<span>Design and build by <strong style="color:var(--paper);font-weight:500">Amirreza Ashab</strong>, 2026</span></div></div></footer>';
}
export function toastBar() {
    return !state.toast || state.route === "cart" || state.route === "checkout" ? "" : '<div role="status" style="position:fixed;z-index:60;left:50%;bottom:24px;transform:translateX(-50%);width:max-content;max-width:calc(100% - 32px);background:var(--espresso);color:var(--paper);border-radius:999px;padding:8px 8px 8px 22px;display:flex;align-items:center;gap:16px;box-shadow:0 24px 48px -20px oklch(18.14% 0.0090 59.04 / .7)"><span style="font-weight:600">' + escapeHtml(state.toast) + '</span><button type="button" class="btn btn-light" data-act="cart" style="min-height:44px;padding:0 18px;font-size:14px">View bag</button></div>';
}
export function picture(src: string, alt: string, className: string, sizes: string, extra?: string) {
    const base = src.replace(/\.jpg$/, "");
    // With data saver on, the large size is left out, so even a sharp screen gets the 640 px file.
    const srcset = (format: string) => base + "-640." + format + " 640w" + (saveData() ? "" : ", " + base + "-1080." + format + " 1080w");
    return '<picture><source type="image/avif" srcset="' + srcset("avif") + '" sizes="' + sizes + '"><source type="image/webp" srcset="' + srcset("webp") + '" sizes="' + sizes + '"><img class="' + className + '" src="' + src + '" alt="' + alt + '" loading="lazy" decoding="async"' + (extra || "") + "></picture>";
}

// ---------------------------------------------------------------------------
// Quick view
// ---------------------------------------------------------------------------
export function quickView() {
    if (!state.qv) {
        return "";
    }
    const id = state.qv;
    const coffee = COFFEES[id];
    const price = unitPrice(id, state.qvSize, false);
    const sizeOptions = [{ id: "250", label: "250 g, " + money(coffee.price) }, { id: "1000", label: "1 kg, " + money(coffee.kilo) }].map((option) => {
        return { id: option.id, label: option.label, on: state.qvSize === option.id };
    });
    function meter(label: string, width: string) {
        return '<span class="muted">' + label + '</span><span aria-hidden="true" style="height:8px;border-radius:8px;background:var(--track)"><span style="display:block;height:100%;border-radius:8px;width:' + width + ';background:var(--ink)"></span></span>';
    }
    return '<dialog class="qv-wrap" aria-labelledby="qv-title" data-key="qv-dlg"><div class="qv-back" data-act="qvclose"></div><div class="qv"><button type="button" class="qv-x" data-act="qvclose" aria-label="Close quick view">&times;</button><div class="art a' + coffee.art.slice(1) + '" role="img" aria-label="Photo for ' + coffee.name + '" style="min-height:320px"></div><div style="padding:clamp(22px,3vw,36px);display:flex;flex-direction:column;gap:16px"><span class="mono muted">' + coffee.no + " / " + coffee.roast + " / " + coffee.origin + '</span><h2 id="qv-title" class="h2" style="font-size:clamp(36px,4vw,56px)">' + coffee.name + '</h2><p class="serif" style="margin:0;font-size:24px;line-height:1.15">' + coffee.notes + '</p><p class="muted" style="margin:0;font-size:16px">' + coffee.desc + '</p><div style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:12px 14px;font-size:14px">' + meter("Acidity", coffee.acid) + meter("Sweetness", coffee.sweet) + meter("Body", coffee.body) + "</div>" + stockBadge(id) + '<div role="group" aria-label="Bag size" style="display:flex;flex-wrap:wrap;gap:8px">' + chips(sizeOptions, "qvsize") + '</div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding-top:6px"><button type="button" class="btn btn-acc" data-act="qvadd" style="background:' + ACCENT + ';flex:1 1 200px;min-height:56px;font-size:17px">Add to bag, ' + money(price) + '</button><button type="button" class="linkbtn" data-act="open" data-id="' + id + '">Full details</button></div></div></div></dialog>';
}
export function roastLevel(id: CoffeeId, isLarge?: boolean) {
    const extras = COFFEE_EXTRAS[id];
    return '<div style="display:flex;flex-direction:column;gap:' + (isLarge ? 10 : 6) + 'px"><span class="mono" style="display:flex;justify-content:space-between;gap:8px;letter-spacing:0;text-transform:none;font-size:13px"><span class="muted">Roast level</span><strong style="font-weight:600">' + extras.lvlLabel + '</strong></span><span role="img" aria-label="Roast level: ' + extras.lvlLabel + ", " + extras.lvl + ' out of 100" class="roastbar" style="height:' + (isLarge ? 12 : 8) + 'px"><i style="left:' + extras.lvl + '%"></i></span><span class="mono muted" aria-hidden="true" style="display:flex;justify-content:space-between;letter-spacing:0;text-transform:none;font-size:11px"><span>Light</span><span>Medium</span><span>Dark</span></span></div>';
}
export function starRow(rating: number, size?: number) {
    let html = "";
    size = size || 16;
    for (let star = 1;star <= 5;star++) {
        html += '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="' + (star <= Math.round(rating) ? ACCENT : "none") + '" stroke="' + (star <= Math.round(rating) ? ACCENT : "currentColor") + '" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    }
    return '<span style="display:inline-flex;gap:2px;vertical-align:middle">' + html + "</span>";
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
export function applyTheme() {
    const isDark = state.theme === "dark";
    document.documentElement.classList.toggle("theme-dark", isDark);
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
        themeMeta.setAttribute("content", isDark ? "#0E0B09" : "#15110E");
    }
}
/** Footer switches for the display preferences; each starts from the device setting. */
function displaySwitches() {
    const sw = (name: string, label: string, on: boolean) => '<button type="button" class="motion-toggle pref-toggle" data-act="pref" data-val="' + name + '" aria-pressed="' + on + '">' + label + '</button>';
    return '<div role="group" aria-label="Display" class="pref-group">' + sw('motion', 'Reduce motion', reducedMotion()) + sw('contrast', 'More contrast', moreContrast()) + sw('data', 'Save data', saveData()) + '</div>';
}
/**
 * Bring the theme switch in line with the theme without redrawing the page: the theme is
 * all CSS (a class on <html>), and only this one button's icon and state depend on it.
 */
export function syncThemeButton() {
    const html = themeButton();
    document.querySelectorAll<HTMLElement>('[data-act="theme"]').forEach((button) => {
        const scratch = document.createElement('div');
        scratch.innerHTML = html;
        const fresh = scratch.firstElementChild!;
        button.setAttribute('aria-pressed', fresh.getAttribute('aria-pressed')!);
        button.innerHTML = fresh.innerHTML;
    });
}
function themeButton() {
    const isDark = state.theme === "dark";
    const icon = isDark ? '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' : '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
    return '<button type="button" class="navlink icon-btn" data-act="theme" aria-label="Dark mode" aria-pressed="' + isDark + '">' + icon + "</button>";
}

// ---------------------------------------------------------------------------
// Colours, tasting-note icons and origin map
// ---------------------------------------------------------------------------
export const COFFEE_COLOURS: Record<CoffeeId, { c: string; deep: string; name: string }> = { c1: { c: "oklch(41.83% 0.1143 288.90)", deep: "oklch(29.10% 0.0793 288.65)", name: "Blueberry violet" }, c2: { c: "oklch(52.05% 0.1584 30.30)", deep: "oklch(33.08% 0.0980 30.01)", name: "Apple red" }, c3: { c: "oklch(39.83% 0.1290 359.48)", deep: "oklch(25.59% 0.0764 357.75)", name: "Blackcurrant" }, c4: { c: "oklch(53.45% 0.0926 62.36)", deep: "oklch(33.19% 0.0556 62.75)", name: "Hazelnut" } };
const NOTE_ICONS: Record<string, string> = { Blueberry: '<circle cx="9" cy="14" r="5"/><circle cx="16" cy="10.5" r="4.2"/><path d="M7.6 10.4l1.4 1.2 1.4-1.2M14.8 7.2l1.2 1 1.2-1"/>', Jasmine: '<circle cx="12" cy="12" r="1.8"/><path d="M12 10.2C10.4 7 11 4 12 3c1 1 1.6 4 0 7.2zM13.7 11.4c2.6-2.4 5.6-2.8 6.9-2.2-.4 1.4-2.8 3.4-6.9 2.2zM13 13.6c3.2 1.6 4.6 4.2 4.4 5.6-1.4.2-4-1.4-4.4-5.6zM11 13.6c-.4 4.2-3 5.8-4.4 5.6-.2-1.4 1.2-4 4.4-5.6zM10.3 11.4C6.2 12.6 3.8 10.6 3.4 9.2c1.3-.6 4.3-.2 6.9 2.2z"/>', Bergamot: '<circle cx="12" cy="13" r="7.5"/><circle cx="12" cy="13" r="4.6"/><path d="M12 8.4v9.2M7.4 13h9.2M8.8 9.8l6.4 6.4M15.2 9.8l-6.4 6.4M12 5.5c0-1.5 1-2.5 2.6-2.8"/>', "Red apple": '<path d="M12 7.5c-2.2-1.6-6.6-1.1-7 3.8-.4 4.6 2.6 9.2 4.8 9.2 1 0 1.4-.5 2.2-.5s1.2.5 2.2.5c2.2 0 5.2-4.6 4.8-9.2-.4-4.9-4.8-5.4-7-3.8z"/><path d="M12 7.5c0-2.2.8-3.6 2.4-4.3M12.6 5.6c1.8-1.8 4-1.6 4.8-.8-1 1.4-2.8 1.8-4.8.8z"/>', Panela: '<path d="M4 9l8-4 8 4-8 4zM4 9v7l8 4 8-4V9M12 13v7"/>', "Cacao nib": '<path d="M12 3c4 2.5 5.5 6 5.5 9s-1.5 6.5-5.5 9c-4-2.5-5.5-6-5.5-9S8 5.5 12 3z"/><path d="M12 3v18M9 6.5c1 3.5 1 7.5 0 11M15 6.5c-1 3.5-1 7.5 0 11"/>', Blackcurrant: '<path d="M12 3v4M12 7l-4 4M12 7l4 4M12 7v6"/><circle cx="7.5" cy="13.5" r="2.8"/><circle cx="16.5" cy="13.5" r="2.8"/><circle cx="12" cy="16" r="2.8"/><circle cx="9.5" cy="19.5" r="2"/>', Grapefruit: '<path d="M3.5 12a8.5 8.5 0 0 0 17 0z"/><path d="M6 12a6 6 0 0 0 12 0M12 12v6M12 12l-4.2 4.2M12 12l4.2 4.2"/>', "Brown sugar": '<path d="M3 11l5-2.5 5 2.5-5 2.5zM3 11v5l5 2.5 5-2.5v-5M8 13.5v5M11 8l5-2.5 5 2.5-5 2.5M21 8v5l-5 2.5"/>', Hazelnut: '<path d="M12 8c4.5 0 7 3.5 7 6.5S16 21 12 21s-7-3.5-7-6.5S7.5 8 12 8z"/><path d="M5.5 11c1.5-1.6 4-2.4 6.5-2.4s5 .8 6.5 2.4M12 8c0-2 .5-3.5 2-5"/>', "Milk chocolate": '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M5 9.2h14M5 14.8h14M12 3.5v17"/>', "Dried fig": '<path d="M12 5c-1 0-1.5-.8-1.5-2M12 5c3.5 3 7 5.5 7 10a7 7 0 0 1-14 0c0-4.5 3.5-7 7-10z"/><path d="M9.5 15.5l1 1M13.5 13.5l1 1M12 18l.8.8"/>' };
function noteIcon(name: string, size?: number) {
    const paths = NOTE_ICONS[name];
    return paths ? (size = size || 22, '<svg class="nicon" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>") : "";
}
export function tastingNotes(id: CoffeeId, size?: string) {
    return '<ul class="notes ' + (size || "") + '" aria-label="Tasting notes">' + COFFEES[id].n.map((note) => "<li>" + noteIcon(note) + "<span>" + note + "</span></li>").join("") + "</ul>";
}
export function coffeeVars(id: CoffeeId) {
    const colour = COFFEE_COLOURS[id];
    return colour ? "--c:" + colour.c + ";--cd:" + colour.deep + ";" : "";
}
