/** The coffees: details, prices, stock, brew methods, roast data and sample reviews. */
import { ACCENT, state } from './state.ts';
import type { BrewMethod, BrewStep, Coffee, CoffeeExtra, CoffeeId, Flight, Review, TasteScores } from './types.ts';

// ---------------------------------------------------------------------------
// Catalogue data
// ---------------------------------------------------------------------------
export const COFFEES: Record<CoffeeId, Coffee> = { c1: { no: "No. 01", name: "Guji Natural", roast: "Filter", tags: ["filter"], notes: "Blueberry, jasmine, bergamot", n: ["Blueberry", "Jasmine", "Bergamot"], origin: "Guji, Ethiopia", variety: "Ethiopian heirloom", process: "Natural, sun-dried", alt: "2,150 m", altN: 2150, price: 19, kilo: 64, acid: "80%", sweet: "80%", body: "40%", art: "a1", desc: "Dried whole in the sun on raised beds, so the fruit soaks into the seed. The result is our most aromatic coffee: perfumed, berry-sweet and light on the tongue.", cup: "High, sparkling acidity with a tea-like body. Drink it black.", method: "V60", recipe: "15 g of coffee to 250 g of water at 94 \xB0C, three minutes start to finish." }, c2: { no: "No. 02", name: "Huila Washed", roast: "Filter + Espresso", tags: ["filter", "espresso"], notes: "Red apple, panela, cacao nib", n: ["Red apple", "Panela", "Cacao nib"], origin: "Huila, Colombia", variety: "Caturra and Castillo", process: "Fully washed", alt: "1,780 m", altN: 1780, price: 17, kilo: 58, acid: "60%", sweet: "80%", body: "60%", art: "a2", desc: "A clean, washed Colombian that tastes like biting into a crisp apple, with raw cane sugar on the finish. Roasted to work as filter and as espresso.", cup: "Balanced and sweet, with enough body to carry a splash of milk.", method: "AeroPress", recipe: "18 g of coffee to 250 g of water at 88 \xB0C, pressed at two minutes." }, c3: { no: "No. 03", name: "Nyeri AA", roast: "Filter", tags: ["filter"], notes: "Blackcurrant, pink grapefruit, brown sugar", n: ["Blackcurrant", "Grapefruit", "Brown sugar"], origin: "Nyeri, Kenya", variety: "SL28 and SL34", process: "Double washed", alt: "1,900 m", altN: 1900, price: 21, kilo: 72, acid: "100%", sweet: "60%", body: "60%", art: "a3", desc: "Grown on red volcanic soil and fermented twice. Expect the sharp, juicy acidity Kenyan coffee is famous for, like blackcurrant cordial with a squeeze of grapefruit.", cup: "The brightest cup we roast. Juicy, tart and long.", method: "Chemex", recipe: "15 g of coffee to 250 g of water at 94 \xB0C, four and a half minutes." }, c4: { no: "No. 04", name: "Minas Daybreak", roast: "Espresso", tags: ["espresso"], notes: "Hazelnut, milk chocolate, dried fig", n: ["Hazelnut", "Milk chocolate", "Dried fig"], origin: "Sul de Minas, Brazil", variety: "Yellow Bourbon", process: "Pulped natural", alt: "1,150 m", altN: 1150, price: 16, kilo: 54, acid: "40%", sweet: "80%", body: "100%", art: "a4", desc: "Our comfort coffee. Lower-grown and pulped natural, it is round, nutty and low in acidity, and it pulls a thick, syrupy shot.", cup: "Heavy, sweet and smooth. Built for espresso and flat whites.", method: "Espresso", recipe: "18 g in, 36 g out, in 28 to 30 seconds at 93 \xB0C." } };
export const COFFEE_IDS: CoffeeId[] = ["c1", "c2", "c3", "c4"];
export const FLIGHT_PRICE = 36;
export const FLIGHT: Flight = { name: "The Tasting Flight", art: "af", price: FLIGHT_PRICE };
export const STOCK: Record<CoffeeId, number> = { c1: 14, c2: 32, c3: 9, c4: 41 };
export function stockBadge(id: CoffeeId) {
    const left = STOCK[id];
    return left < 20 ? '<span class="stock" style="color:var(--danger)"><i style="background:' + ACCENT + '"></i>Only ' + left + " bags left from this roast</span>" : '<span class="stock" style="color:var(--success)"><i style="background:var(--green-700)"></i>In stock, roasted to order</span>';
}
export const BREW_METHODS: Record<string, BrewMethod> = { v60: { label: "V60", ratio: 16, temp: "94 \xB0C", target: 180, max: 4, grind: "Medium-fine, like table salt", tip: "Pour in slow circles from the centre out, and keep the water off the paper." }, aeropress: { label: "AeroPress", ratio: 14, temp: "88 \xB0C", target: 120, max: 1, grind: "Fine to medium", tip: "Cooler water keeps a light roast sweet. Stop pressing when you hear the hiss." }, french: { label: "French press", ratio: 15, temp: "95 \xB0C", target: 240, max: 4, grind: "Coarse, like sea salt", tip: "Plunge only halfway and pour gently. The grounds stay at the bottom and the cup stays clean." }, chemex: { label: "Chemex", ratio: 17, temp: "94 \xB0C", target: 270, max: 4, grind: "Medium-coarse", tip: "Rinse the thick paper filter well first. It keeps the cup clean and sweet." } };
export function brewSteps(method: string, water: number, dose: number) {
    const bloom = dose * 2;
    const midPour = Math.round(water * 0.6 / 10) * 10;
    const steps = { v60: [[0, "Bloom: pour " + bloom + " g and give it a swirl"], [40, "Pour to " + midPour + " g in slow circles"], [75, "Pour to " + water + " g"], [105, "Let it draw down"]], aeropress: [[0, "Pour all " + water + " g and stir for 10 seconds"], [15, "Fit the cap and let it steep"], [90, "Press gently for 30 seconds"]], french: [[0, "Pour all " + water + " g and put the lid on"], [20, "Let it steep. Hands off."], [225, "Break the crust and skim the foam"]], chemex: [[0, "Bloom: pour " + bloom + " g"], [45, "Pour to " + midPour + " g"], [120, "Pour to " + water + " g"], [180, "Let it draw down"]] };
    return steps[method as keyof typeof steps] as BrewStep[];
}
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function nextRoastDayLabel() {
    const today = /* @__PURE__ */ new Date();
    for (let offset = 0;offset < 7;offset++) {
        const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
        if (day.getDay() === 2 || day.getDay() === 5) {
            return DAY_NAMES[day.getDay()] + " " + day.getDate() + " " + MONTH_NAMES[day.getMonth()];
        }
    }
    return "";
}

// ---------------------------------------------------------------------------
// Coffee details, recipes and reviews
// ---------------------------------------------------------------------------
export const COFFEE_EXTRAS: Record<CoffeeId, CoffeeExtra> = { c1: { lvl: 16, lvlLabel: "Light", group: "light", flav: ["fruity", "floral"], mkey: "v60", code: "HB-0114", rec: { method: "V60", dose: 16, water: 250, ratio: 16, temp: "94 \xB0C", grind: "600 \xB5m, like table salt" } }, c2: { lvl: 36, lvlLabel: "Light-medium", group: "light", flav: ["fruity", "chocolate"], mkey: "aeropress", code: "HB-0227", rec: { method: "AeroPress", dose: 18, water: 250, ratio: 14, temp: "88 \xB0C", grind: "500 \xB5m, fine to medium" } }, c3: { lvl: 22, lvlLabel: "Light", group: "light", flav: ["fruity"], mkey: "chemex", code: "HB-0309", rec: { method: "Chemex", dose: 15, water: 250, ratio: 17, temp: "94 \xB0C", grind: "800 \xB5m, medium-coarse" } }, c4: { lvl: 58, lvlLabel: "Medium", group: "medium", flav: ["chocolate"], mkey: "french", code: "HB-0441", rec: { method: "Espresso", dose: 18, water: 36, ratio: 2, temp: "93 \xB0C", grind: "250 \xB5m, fine", steps: [[0, "Dose 18 g, level and tamp"], [0, "Start the shot"], [7, "First drops appear"], [28, "Stop at 36 g in the cup"]] } } };
export const FLAVOUR_SCORES: Record<CoffeeId, TasteScores> = { c1: { fruity: 2, floral: 3, choc: 0, bright: 2 }, c2: { fruity: 2, floral: 0, choc: 2, bright: 1 }, c3: { fruity: 3, floral: 1, choc: 0, bright: 3 }, c4: { fruity: 1, floral: 0, choc: 3, bright: 0 } };
const SAMPLE_REVIEWS: Record<CoffeeId, Review[]> = { c1: [{ n: "Mina R.", s: 5, b: "V60", d: "2 weeks ago", t: "Smells like a bowl of blueberries the second you open the bag. Best at 94 degrees, black." }, { n: "Tom H.", s: 5, b: "V60", d: "1 month ago", t: "Floral and light. My partner, who drinks lattes, asked for a second cup." }, { n: "Sara K.", s: 4, b: "AeroPress", d: "1 month ago", t: "Lovely, but too delicate for milk. Brew it as a filter coffee." }], c2: [{ n: "Daniel P.", s: 5, b: "AeroPress", d: "1 week ago", t: "Works every way I brew it. Apple up front, sugar on the finish." }, { n: "Lea M.", s: 4, b: "Espresso", d: "3 weeks ago", t: "Sweet and clean as espresso. Pulls a little fast, so grind finer." }, { n: "Omar S.", s: 5, b: "French press", d: "2 months ago", t: "My everyday bag now. Easy to get right before work." }], c3: [{ n: "Hannah W.", s: 5, b: "Chemex", d: "5 days ago", t: "Like blackcurrant juice. Bright, but in a good way." }, { n: "Reza A.", s: 4, b: "V60", d: "3 weeks ago", t: "Sharp at first. It opens up as it cools, so give it a few minutes." }, { n: "Jo L.", s: 5, b: "Chemex", d: "1 month ago", t: "The most exciting coffee I have tried this year." }], c4: [{ n: "Marco D.", s: 5, b: "Espresso", d: "4 days ago", t: "Thick, sweet shot with a hazelnut finish. Perfect in a flat white." }, { n: "Nina F.", s: 4, b: "Moka pot", d: "2 weeks ago", t: "Chocolatey and low in acidity, exactly what I wanted." }, { n: "Ali G.", s: 5, b: "Espresso", d: "1 month ago", t: "Forgiving to dial in. Tastes good across a wide range of grinds." }] };
export function reviewsFor(id: CoffeeId) {
    return (state.myReviews[id] || []).concat(SAMPLE_REVIEWS[id]);
}
export function ratingSummary(id: CoffeeId) {
    const reviews = reviewsFor(id);
    let total = 0;
    reviews.forEach((review) => {
        total += review.s;
    });
    return { avg: Math.round(total / reviews.length * 10) / 10, n: reviews.length + 37 };
}
