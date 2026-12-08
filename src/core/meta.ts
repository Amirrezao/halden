/** Title, description, canonical URL and structured data for the current page. */
import { COFFEES, COFFEE_IDS, STOCK } from './catalogue.ts';
import type { Route } from './types.ts';

/** Page modules add structured data for their own routes, so core code stays small. */
const LD: Partial<Record<Route, (url: string) => object[]>> = {};
export function registerLd(route: Route, build: (url: string) => object[]): void {
    LD[route] = build;
}

/** The returns promise shown in "Delivery and returns" on every coffee page. */
const RETURN_POLICY = { "@type": "MerchantReturnPolicy", applicableCountry: ["GB", "DE", "FR", "NL", "US", "CA"], returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 30, returnMethod: "https://schema.org/ReturnByMail", returnFees: "https://schema.org/FreeReturn" };
/** Standard UK delivery as shown on the coffee page: roasted and sent within 2 days, 2 to 4 days in transit. */
const SHIPPING = { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: 4, currency: "USD" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "GB" }, deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 2, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" } } };
import { money } from './format.ts';
import { SITE_URL, routePath } from './routing.ts';
import { state } from './state.ts';

// ---------------------------------------------------------------------------
// Page meta (title, description, structured data)
// ---------------------------------------------------------------------------
/** Title, description, canonical URL and structured data for the current page. */
function pageMeta() {
    const route = state.route;
    const coffee = COFFEES[state.pid] || COFFEES.c1;
    const META = { home: ["Halden Coffee Roasters | Light-roast single-origin coffee", "Four single-origin coffees, roasted light twice a week so the fruit still shows in the cup. Shop, take the four-question taste quiz or brew along with our timer."], shop: ["Shop all coffees | Halden Coffee Roasters", "Four light-roast single origins from Ethiopia, Colombia, Kenya and Brazil. Filter by flavour, roast level and brew style. From $16 a bag."], brew: ["Brew guide with a live timer | Halden Coffee Roasters", "Recipes for V60, AeroPress, French press and Chemex. Start from the water you want or the coffee you have, set your ratio, and we time every pour with you."], about: ["About us and our four farms | Halden Coffee Roasters", "A small roaster that roasts light. Meet the four farms on the coffee belt behind this season\u2019s coffees, and the three rules we roast by."], roast: ["Find my roast: look up your batch | Halden Coffee Roasters", "Type the batch code from the back of your bag to see the roast date, cup score and the full roast curve of your coffee."], account: ["Your subscription | Halden Coffee Roasters", "Manage your Halden coffee subscription."], cart: ["Your bag | Halden Coffee Roasters", "Your Halden bag."], checkout: ["Checkout | Halden Coffee Roasters", "Checkout."], confirm: ["Order confirmed | Halden Coffee Roasters", "Order confirmed."], notfound: ["Page not found | Halden Coffee Roasters", "This page has gone cold."], making: ["How this site was made | Halden Coffee Roasters", "The decisions behind Halden: no framework, every page prerendered, motion with an off switch, accessibility built in, privacy on the device and honest data, with the numbers to back them up."], growers: ["The growers behind our coffee | Halden Coffee Roasters", "Who grows our four coffees in Ethiopia, Colombia, Kenya and Brazil, how they pick and dry the fruit, and how you can taste it in the cup."], glossary: ["Coffee glossary: every term in plain English | Halden Coffee Roasters", "Natural, washed, Agtron, bloom, first crack, FOB and more: every coffee word on our site explained in a sentence or two, from the farm to the cup."], article: ["How to read a coffee bag | Halden Coffee Roasters", "Roast date, origin, process, variety, altitude, roast colour, tasting notes and batch code: what each means and the order to read them, worked through on a real label."] };
    let meta = META[route as keyof typeof META] || META.home;
    let image = SITE_URL + "img/halden-og-1200x628.jpg";
    let shareImage = "";
    let shareAlt = "";
    if (route === "checkout") {
        // Each step is a page to the visitor, so each gets its own title.
        meta = ["Checkout: " + (["Details", "Delivery", "Payment"][state.step - 1] || "Details") + " | Halden Coffee Roasters", meta[1]];
    }
    if (route === "product") {
        meta = [coffee.name + ", " + coffee.origin + " | Halden Coffee Roasters", coffee.name + ": " + coffee.notes.toLowerCase() + ". " + coffee.process + ", grown at " + coffee.alt + ". Light roast, 250 g from " + money(coffee.price) + ", roasted to order."];
        image = SITE_URL + { c1: "img/cherries-branch.jpg", c2: "img/latte-cup-wood.jpg", c3: "img/beans-scatter.jpg", c4: "img/espresso-sunset.jpg" }[state.pid];
        // Shared links show the coffee's bag, rendered at build time (scripts/posters.ts).
        shareImage = SITE_URL + "img/share/" + routePath("product", state.pid).split("/")[1] + ".jpg";
        shareAlt = coffee.name + " coffee bag by Halden Coffee Roasters: " + coffee.notes.toLowerCase();
    }
    if (route === "article") {
        image = SITE_URL + "img/article-bag.jpg";
    }
    if (route === "growers") {
        image = SITE_URL + "img/grower-guji.jpg";
    }
    const url = SITE_URL + routePath(route, state.pid);
    const noIndex = route === "account" || route === "cart" || route === "checkout" || route === "confirm" || route === "notfound";
    const organisation = { "@type": "Organization", "@id": SITE_URL + "#org", name: "Halden Coffee Roasters", url: SITE_URL, logo: SITE_URL + "img/hero-roastery.jpg", hasMerchantReturnPolicy: RETURN_POLICY };
    let ld;
    if (route === "product") {
        ld = { "@context": "https://schema.org", "@graph": [{ "@type": "Product", name: coffee.name, description: coffee.desc, image: shareImage ? [image, shareImage] : image, sku: "HALDEN-" + state.pid.toUpperCase(), brand: { "@type": "Brand", name: "Halden" }, category: "Coffee", additionalProperty: [{ "@type": "PropertyValue", name: "Origin", value: coffee.origin }, { "@type": "PropertyValue", name: "Process", value: coffee.process }, { "@type": "PropertyValue", name: "Altitude", value: coffee.alt }, { "@type": "PropertyValue", name: "Tasting notes", value: coffee.notes }], size: "250 g", offers: { "@type": "Offer", url: url, priceCurrency: "USD", price: coffee.price.toFixed(2), availability: STOCK[state.pid] < 20 ? "https://schema.org/LimitedAvailability" : "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", seller: { "@id": SITE_URL + "#org" }, shippingDetails: SHIPPING, hasMerchantReturnPolicy: RETURN_POLICY } }, organisation, { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Shop", item: SITE_URL + "shop/" }, { "@type": "ListItem", position: 2, name: coffee.name, item: url }] }] };
    }
    else if (LD[route]) {
        ld = { "@context": "https://schema.org", "@graph": [organisation, ...LD[route]!(url)] };
    }
    else if (route === "shop") {
        ld = {
            "@context": "https://schema.org", "@type": "ItemList", name: "All coffees", itemListElement: COFFEE_IDS.map((id, index) => {
                return { "@type": "ListItem", position: index + 1, url: SITE_URL + routePath("product", id), name: COFFEES[id].name };
            })
        };
    }
    else {
        ld = { "@context": "https://schema.org", "@graph": [organisation, { "@type": "WebSite", name: "Halden Coffee Roasters", url: SITE_URL, publisher: { "@id": SITE_URL + "#org" } }] };
    }
    return { title: meta[0], desc: meta[1], url: url, image: shareImage || image, imageAlt: shareAlt, robots: noIndex ? "noindex, follow" : "index, follow", ld: JSON.stringify(ld) };
}
function setAttr(selector: string, attr: string, value: string) {
    const el = document.querySelector<HTMLElement>(selector);
    if (el) {
        el.setAttribute(attr, value);
    }
}
export function applyMeta() {
    const meta = pageMeta();
    document.title = meta.title;
    setAttr('meta[name="description"]', "content", meta.desc);
    setAttr('meta[property="og:title"]', "content", meta.title);
    setAttr('meta[property="og:description"]', "content", meta.desc);
    setAttr('meta[property="og:url"]', "content", meta.url);
    setAttr('meta[property="og:image"]', "content", meta.image);
    setAttr('link[rel="canonical"]', "href", meta.url);
    setAttr('meta[name="robots"]', "content", meta.robots);
    const ldScript = document.getElementById("ldjson");
    if (ldScript) {
        ldScript.textContent = meta.ld;
    }
    window.__haldenMeta = meta;
}
