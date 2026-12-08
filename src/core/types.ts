/** Shared types for the catalogue, the bag, orders and the app state. */
// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One of the four coffees: "c1" to "c4". */
export type CoffeeId = string;
/** A coffee, or "flight" for the four-bag Tasting Flight. */
type ProductId = string;

export type Route = 'home' | 'shop' | 'product' | 'brew' | 'about' | 'account' | 'roast' | 'cart' | 'checkout' | 'confirm' | 'notfound' | 'growers' | 'glossary' | 'article' | 'making';

export interface Coffee {
    no: string; name: string; roast: string; tags: string[]; notes: string; n: string[];
    origin: string; variety: string; process: string; alt: string; altN: number;
    price: number; kilo: number; acid: string; sweet: string; body: string; art: string;
    desc: string; cup: string; method: string; recipe: string;
}
export interface Flight { name: string; art: string; price: number }

export type BrewStep = [seconds: number, text: string];
export interface BrewMethod { label: string; ratio: number; temp: string; target: number; max: number; grind: string; tip: string }
interface Recipe { method: string; dose: number; water: number; ratio: number; temp: string; grind: string; steps?: BrewStep[] }
export interface CoffeeExtra { lvl: number; lvlLabel: string; group: string; flav: string[]; mkey: string; code: string; rec: Recipe }
export type TasteKey = 'fruity' | 'floral' | 'choc' | 'bright';
export type TasteScores = Record<TasteKey, number>;

interface Gift { to: string; from: string; msg: string }
interface CartLine { key: string; id: ProductId; size: string; grind: string; sub: boolean; qty: number; gift?: Gift | null }
export interface SummaryLine { key: string; id: ProductId; name: string; art: string; qty: number; unit: string; total: string; meta: string; note: string }
interface OrderLine { id?: string; name: string; art: string; qty: number; meta: string; total: string }
interface Order { no: string; first: string; email: string; address: string; ship: string; total: string; lines: OrderLine[]; hasSub?: boolean; pts?: number }
export interface Review { n: string; s: number; b: string; d: string; t: string; mine?: boolean }
export interface Batch { id: CoffeeId; ago: number; time: number; fc: number; charge: number; drop: number; size: string; agtron: number; score: number; roaster: string }
export interface ChipOption { id: string; label: string; on: boolean }
export interface CheckoutForm { email: string; first: string; last: string; address: string; city: string; post: string; country: string; cname: string; cnum: string; cexp: string; cvc: string }
export interface Subscription { id: CoffeeId; size: string; grind: string; freq: number; paused: boolean; skip: boolean; cups: number; cancelled: boolean }
export interface HistoryEntry { route: Route; pid: CoffeeId; y?: number; to?: CoffeeId | null }
export interface RouteTarget { route: Route; pid?: CoffeeId; lost?: string; step?: number }
export type GiftFieldKey = 'fTo' | 'fFrom' | 'fMsg';
export type ReviewFieldKey = 'rvName' | 'rvText';

export interface State {
    route: Route; pid: CoffeeId; cart: CartLine[]; filter: string; sort: string; q1: string; q2: string; q3: string; q4: string; qStep: number;
    pSize: string; pGrind: string; pSub: boolean; pQty: number;
    method: string; brewBasis: 'water' | 'coffee'; brewAmt: number; brewRatio: Record<string, number>; grindUm: Record<string, number>; compass: number; elapsed: number; running: boolean;
    step: number; ship: string; err: string; f: CheckoutForm; order: Order | null; toast: string;
    fGrind: string; fGift: boolean; fTo: string; fFrom: string; fMsg: string;
    qv: CoffeeId | null; subDraft: Subscription | null; subStep: number; errs: Record<string, string>; qvSize: string; promo: boolean; sub: Subscription;
    ratings: Record<CoffeeId, number>; subMsg: string; fFlav: string; fNote: string; fRoast: string;
    rvName: string; rvText: string; rvStars: number; rvMsg: string; rvErr: string; myReviews: Record<CoffeeId, Review[]>;
    batch: string; batchErr: string; batchHit: string | null; points: number; redeemed: Record<string, string>;
    refCopied: boolean; theme: 'light' | 'dark'; lost: string; origin: CoffeeId; pView: string; hist: HistoryEntry[];
}

/** Extra keys navigate() understands on top of state changes. */
export type NavigateOptions = Partial<State> & { __back?: boolean; __y?: number; __to?: CoffeeId | null };

/** Head tags for the current page, also read by the build-time prerender. */
interface PageMeta { title: string; desc: string; url: string; image: string; imageAlt?: string; robots: string; ld: string }

declare global {
    interface Window { __haldenMeta?: PageMeta; kbNav?: boolean; lastY?: number }
}
