/**
 * Content pages: the people behind each coffee, a glossary of every coffee word on the
 * site, and a long-form article on reading a coffee bag, worked through on our own label.
 */
import { BATCHES, batchFor } from '../core/batches.ts';
import { COFFEES, COFFEE_IDS } from '../core/catalogue.ts';
import { ORIGINS, latLonText } from '../core/origins.ts';
import { href, root } from '../core/routing.ts';
import type { CoffeeId, Route } from '../core/types.ts';
import { coffeeVars, picture } from '../core/ui.ts';
import { registerLd } from '../core/meta.ts';
import { SITE_URL } from '../core/routing.ts';
import { GLOSSARY } from './product-data.ts';

const BUYING_NOTE = 'We buy each lot direct, after cupping it at origin, and pay the farm before the coffee ships. Prices paid are on every coffee page.';

// ---------------------------------------------------------------------------
// Growers
// ---------------------------------------------------------------------------
interface Grower { img: string; alt: string; title: string; lead: string; sections: [string, string][]; since: string }

export const GROWERS: Record<CoffeeId, Grower> = {
    c1: {
        img: 'img/grower-guji.jpg',
        alt: 'Raised drying beds covered in red coffee cherries at a washing station in the Guji highlands, with green hills behind',
        title: 'Six hundred farmers, one washing station',
        lead: 'In the Guji highlands most coffee grows in gardens, not plantations: a few hundred trees under native shade, between maize and enset. The cherry from around six hundred of those gardens ends up on the same raised beds.',
        sections: [
            ['Who grows it', 'Each family picks by hand and carries the cherry to the washing station the same day, because cherry starts to ferment within hours. The station pays on delivery, by weight, with a second payment when the lot is sold.'],
            ['How it is dried', 'At the station the cherry goes into water first: unripe and damaged fruit floats and is skimmed off. The rest is spread thin on raised beds and turned by hand several times a day for around three weeks, until the fruit is dark and brittle. Air moving under the beds keeps it drying evenly instead of rotting.'],
            ['What that does to the cup', 'Drying inside the fruit is why this coffee tastes of blueberry and jasmine rather than just "bright". The same beans washed would taste of lemon and tea.'],
            ['Why we buy it', 'We cup the station’s lots blind every season and buy the one we would drink every morning. We pay well above the market price, and we show the figures on the coffee’s page.'],
        ],
        since: '2023',
    },
    c2: {
        img: 'img/grower-huila.jpg',
        alt: 'A small coffee farm on steep green slopes in Huila, with ripe red cherries in front and a farmhouse with a terracotta roof below',
        title: 'Eleven farms, one patio',
        lead: 'Around Pitalito the slopes are too steep for machines, and most farms are a few hectares. Eleven neighbouring families process their coffee together so that each small harvest becomes a lot big enough to sell directly.',
        sections: [
            ['Who grows it', 'Caturra and Castillo trees, picked over several passes because cherries on the same branch ripen weeks apart. Huila has two harvests a year: the main crop in the middle of the year, and a smaller "fly crop" late in the year.'],
            ['How it is processed', 'Each evening the day’s cherry is pulped, left to ferment in tanks for a day or so until the sticky fruit layer loosens, then washed clean. It dries for about two weeks under plastic-covered tunnels that keep the rain off.'],
            ['What that does to the cup', 'Washing removes the fruit before drying, so the flavour comes from the seed itself: clean red apple, cane sugar, a little cacao. Easy to brew, easy to like.'],
            ['Why we buy it', 'Pooling lets the eleven families sell together at a price none of them could get alone. We buy the shared lot, and the price is split by the weight each family brought.'],
        ],
        since: '2024',
    },
    c3: {
        img: 'img/grower-nyeri.jpg',
        alt: 'Concrete washing channels with flowing water and parchment coffee at a cooperative factory near Nyeri, with green trees behind',
        title: 'A factory owned by its farmers',
        lead: 'In Kenya the wet mill is called a factory, and around Othaya it belongs to the farmers who use it. About nine hundred members, each with a few hundred trees on red volcanic soil, deliver cherry there every afternoon of the harvest.',
        sections: [
            ['Who grows it', 'SL28 and SL34, varieties bred in Kenya in the 1930s for flavour under dry conditions. Members sort their cherry on arrival, and the factory records every kilo against their name.'],
            ['How it is processed', 'Pulped the same evening, fermented, then washed in long concrete channels where the densest beans sink and are kept apart. Then the Kenyan step: the coffee soaks under clean water once more before drying on raised tables for around two weeks.'],
            ['What that does to the cup', 'That double washing is why Kenyan coffee tastes so clear and sharp: blackcurrant, grapefruit, a long sweet finish. AA on the label means the largest beans, screen size 17 to 18.'],
            ['Why we buy it', 'The cooperative pays its members after each sale, less its running costs. Buying the same lot every year gives them a price they can plan around.'],
        ],
        since: '2023',
    },
    c4: {
        img: 'img/grower-minas.jpg',
        alt: 'Rolling hills of coffee rows in Sul de Minas, with coffee drying on a large brick patio in front of an old farmhouse',
        title: 'Third generation on the same hill',
        lead: 'Sul de Minas is gentler country: rolling hills, red earth, long dry winters that make drying easy. This farm has been in one family for three generations, and the grandchildren now run it.',
        sections: [
            ['Who grows it', 'Yellow Bourbon, an old variety with lower yields and sweeter fruit. Picking is done in a few passes, stripping the ripest branches first, and the cherry is sorted by ripeness before it is processed.'],
            ['How it is processed', 'Pulped natural: the skin comes off, but the sticky fruit layer stays on the bean while it dries on the brick patio, raked into rows and turned through the day. It is halfway between washed and natural.'],
            ['What that does to the cup', 'The fruit layer adds sweetness and body without the jammy taste of a full natural. Lower altitude means less acidity. Together that is hazelnut, milk chocolate and a thick shot of espresso.'],
            ['Why we buy it', 'Brazilian coffee is often sold anonymously in huge volumes. Buying one farm’s best lot by name, at a premium, is how we keep a comfort coffee that still tastes of somewhere.'],
        ],
        since: '2025',
    },
};

function growerCard(id: CoffeeId, index: number): string {
    const g = GROWERS[id];
    const c = COFFEES[id];
    const o = ORIGINS[id];
    const batch = batchFor(id);
    return '<article class="grower" id="grower-' + id + '" style="' + coffeeVars(id) + '" aria-labelledby="gr-title-' + id + '">'
        + '<figure class="grower-photo">' + picture(root + g.img, g.alt, 'photo', '(max-width: 900px) 100vw, 50vw', index === 0 ? ' fetchpriority="high"' : '') + '</figure>'
        + '<div class="grower-text"><p class="mono muted">' + o.region + ', ' + o.country + ' · ' + latLonText(o) + '</p><h2 id="gr-title-' + id + '" class="h2 grower-title">' + g.title + '</h2><p class="grower-lead">' + g.lead + '</p>'
        + g.sections.map(([h, t]) => '<h3 class="h3 grower-h">' + h + '</h3><p>' + t + '</p>').join('')
        + '<dl class="grower-facts"><div><dt>Coffee</dt><dd>' + c.name + '</dd></div><div><dt>Altitude</dt><dd>' + c.alt + '</dd></div><div><dt>Harvest</dt><dd>' + o.harvest + '</dd></div><div><dt>Process</dt><dd>' + c.process + '</dd></div><div><dt>Buying from them since</dt><dd>' + g.since + '</dd></div></dl>'
        + '<div class="grower-links"><a class="btn btn-ink" href="' + href('product', id) + '" data-act="open" data-id="' + id + '">Taste ' + c.name + '</a>' + (batch ? '<button type="button" class="btn btn-ghost" data-act="batchtry" data-val="' + batch[0] + '">This season’s roast, ' + batch[0] + '</button>' : '') + '</div></div></article>';
}

function growersPage(): string {
    return '<main class="wrap learn"><header class="learn-head"><p class="mono muted">Where it comes from</p><h1 class="h1 learn-h1">The <span class="serif">growers.</span></h1><p class="learn-lead">Four coffees, four very different ways of growing and drying them. Here is who does the work, what they do to the fruit, and how you can taste it.</p><p class="learn-note">' + BUYING_NOTE + '</p>'
        + '<nav class="learn-toc" aria-label="Growers on this page">' + COFFEE_IDS.map((id) => '<a href="#grower-' + id + '">' + ORIGINS[id].country + '<span>' + COFFEES[id].name + '</span></a>').join('') + '</nav></header>'
        + COFFEE_IDS.map(growerCard).join('')
        + '<aside class="learn-next"><h2 class="h3">Keep reading</h2><a class="learn-next-link" href="' + href('article') + '" data-act="go" data-val="article">How to read a coffee bag</a><a class="learn-next-link" href="' + href('glossary') + '" data-act="go" data-val="glossary">The coffee glossary</a></aside></main>';
}

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
interface Entry { id: string; word: string; text: string; see?: Route }

const EXTRA: Entry[] = [
    { id: 'bloom', word: 'Bloom', text: 'The first small pour over fresh grounds. Gas trapped since roasting bubbles out, so the water that follows can reach the coffee evenly. Fresher coffee blooms more.', see: 'brew' },
    { id: 'cherry', word: 'Coffee cherry', text: 'The fruit of the coffee tree. Each cherry holds two seeds, and those seeds, dried and roasted, are what we call coffee beans.', see: 'growers' },
    { id: 'parchment', word: 'Parchment', text: 'The papery husk around each bean once the fruit has been removed. Washed coffee dries in its parchment, which is milled off just before export.' },
    { id: 'firstcrack', word: 'First crack', text: 'The popping sound beans make in the roaster as steam breaks through the cell walls, at around 195 to 205 °C. It marks the start of development, when most roast flavour forms.', see: 'roast' },
    { id: 'development', word: 'Development time', text: 'The time from first crack to the end of the roast, often given as a share of the whole roast. Short development keeps fruit and acidity; long development brings caramel and bitterness.', see: 'roast' },
    { id: 'extraction', word: 'Extraction', text: 'How much of the coffee dissolves into the water. Too little tastes sour and thin, too much tastes bitter and dry. Grind size, time, temperature and ratio all move it.', see: 'brew' },
    { id: 'ratio', word: 'Brew ratio', text: 'Coffee to water by weight, such as 1:16: one gram of coffee for every sixteen grams of water. A lower second number makes a stronger cup.', see: 'brew' },
    { id: 'singleorigin', word: 'Single origin', text: 'Coffee from one place rather than a blend. On a good bag "one place" means a region, a washing station or a farm, not just a country.' },
    { id: 'specialty', word: 'Specialty coffee', text: 'Coffee that scores 80 points or more out of 100 when cupped to the Specialty Coffee Association’s standard, with no primary defects.' },
    { id: 'cupping', word: 'Cupping', text: 'The standard way to taste coffee: ground beans steeped in hot water in a bowl, the crust broken and the coffee slurped from a spoon. Every coffee is scored the same way.' },
    { id: 'washingstation', word: 'Washing station', text: 'A central mill where many small farmers bring their cherry to be processed. In Kenya it is called a factory.', see: 'growers' },
    { id: 'flycrop', word: 'Fly crop', text: 'A smaller second harvest in places with two rainy seasons, such as Colombia. It often comes from the same trees a few months after the main crop.' },
    { id: 'roastdate', word: 'Roast date', text: 'The day the coffee was roasted. The most useful date on a bag: flavour peaks in the weeks after roasting, then fades. A best-before date says much less.', see: 'article' },
];

export function glossaryEntries(): Entry[] {
    const seeFor: Record<string, Route> = { natural: 'growers', washed: 'growers', doublewashed: 'growers', pulped: 'growers', agtron: 'roast', batch: 'roast', fob: 'shop', farmgate: 'shop', cprice: 'shop' };
    const base: Entry[] = Object.values(GLOSSARY).map((t) => ({ id: t.id, word: t.word, text: t.text, see: seeFor[t.id] }));
    return base.concat(EXTRA).sort((a, b) => a.word.localeCompare(b.word));
}

const SEE_LABEL: Partial<Record<Route, string>> = { brew: 'Try it in the brew guide', growers: 'See it at the farms', roast: 'See it on a roast curve', shop: 'See it on any coffee’s page', article: 'Read how to use it' };

function glossaryPage(): string {
    const entries = glossaryEntries();
    const letters = [...new Set(entries.map((e) => e.word[0].toUpperCase()))];
    const groups = letters.map((L) => '<section class="gl-group" aria-labelledby="gl-' + L + '"><h2 id="gl-' + L + '" class="gl-letter">' + L + '</h2><dl class="gl-list">' + entries.filter((e) => e.word[0].toUpperCase() === L).map((e) => '<div class="gl-entry" id="term-' + e.id + '"><dt>' + e.word + '</dt><dd><p>' + e.text + '</p>' + (e.see ? '<a class="gl-see" href="' + href(e.see) + '" data-act="go" data-val="' + e.see + '">' + SEE_LABEL[e.see] + '</a>' : '') + '</dd></div>').join('') + '</dl></section>').join('');
    return '<main class="wrap learn"><header class="learn-head"><p class="mono muted">Words on the bag</p><h1 class="h1 learn-h1">The coffee <span class="serif">glossary.</span></h1><p class="learn-lead">Every coffee word used on this site, in plain English: ' + entries.length + ' terms, from the farm to the cup.</p>'
        + '<nav class="gl-index" aria-label="Jump to a letter">' + letters.map((L) => '<a href="#gl-' + L + '">' + L + '</a>').join('') + '</nav></header>' + groups
        + '<aside class="learn-next"><h2 class="h3">Keep reading</h2><a class="learn-next-link" href="' + href('article') + '" data-act="go" data-val="article">How to read a coffee bag</a><a class="learn-next-link" href="' + href('growers') + '" data-act="go" data-val="growers">Meet the growers</a></aside></main>';
}

// ---------------------------------------------------------------------------
// Article
// ---------------------------------------------------------------------------
export const ARTICLE = {
    title: 'How to read a coffee bag',
    standfirst: 'Eight things printed on a good bag, in the order they are worth reading, worked through on one of ours.',
    published: '2026-12-07',
    minutes: 6,
};

const LABEL_PINS: [string, string][] = [
    ['roast', 'Roasted 1 Dec 2026'],
    ['origin', 'Guji zone, Oromia, Ethiopia'],
    ['process', 'Natural, sun-dried'],
    ['variety', 'Ethiopian heirloom'],
    ['altitude', '2,150 m'],
    ['colour', 'Light roast · Agtron 78'],
    ['notes', 'Blueberry, jasmine, bergamot'],
    ['batch', 'Batch HB-0114'],
];

function labelFigure(): string {
    return '<figure class="bag-label" style="' + coffeeVars('c1') + '"><div class="bag-card" aria-hidden="true"><span class="bag-brand">Halden</span><span class="bag-name">Guji Natural</span>'
        + LABEL_PINS.map(([id, text], i) => '<span class="bag-row"><a class="bag-pin" href="#read-' + id + '" tabindex="-1">' + (i + 1) + '</a>' + text + '</span>').join('')
        + '<span class="bag-weight">250 g · whole bean</span></div><figcaption>The back of our Guji Natural bag. Each number matches a section below.</figcaption></figure>';
}

const SECTIONS: [string, string, string][] = [
    ['roast', 'The roast date', 'Read this first. Coffee is a fresh food: the aromatics that make a light roast taste of fruit and flowers fade over the weeks after roasting. Look for the day it was roasted, not a best-before date, which can be a year away and tells you almost nothing. Filter coffee usually tastes best from about a week to a month after roasting; espresso often a little later, once more of the gas has gone. Our bags carry the roast day, and we roast twice a week so yours is never old.'],
    ['origin', 'Where it was grown, and by whom', 'A country is a start. A region is better. A washing station, a cooperative or a farm means someone can trace the coffee to the people who grew it, and usually that they were paid for quality rather than volume. "Guji zone, Oromia" narrows ours to one corner of southern Ethiopia, and our growers page tells you which station.'],
    ['process', 'The process', 'This tells you what happened to the fruit around the bean, and it changes the taste more than almost anything else. Natural coffee dries inside the whole cherry and tastes jammy and fruit-led. Washed coffee has the fruit removed first and tastes clean and bright. Pulped natural, or honey, sits between the two. If you have liked one coffee, the process is the quickest clue to finding another.'],
    ['variety', 'The variety', 'Coffee trees come in varieties, like apples. Some are bred for yield, some for flavour. Names such as SL28, Bourbon or Gesha tell enthusiasts a lot; for everyone else, a named variety at least shows the roaster knows where the coffee came from. "Ethiopian heirloom" means a mix of local varieties growing wild and in gardens, too many to name.'],
    ['altitude', 'The altitude', 'Higher farms are cooler, so the cherry ripens slowly and the bean packs in more sugar and acidity. As a rough guide, coffee from above about 1,800 metres tastes brighter and fruitier, and from lower farms rounder and nuttier. Ours range from 1,150 metres in Brazil to 2,150 metres in Ethiopia, and you can taste the difference side by side.'],
    ['colour', 'Roast level, and the number behind it', '"Light", "medium" and "dark" mean different things at different roasters. A colour reading means the same everywhere: Agtron measures how much light the ground coffee reflects, so a higher number is a lighter roast. If a bag gives one, you can compare roasters fairly. Ours print it on every bag.'],
    ['notes', 'Tasting notes', 'Blueberry, jasmine, bergamot does not mean anything was added. Tasting notes describe what the coffee resembles to the people who cupped it, the way wine is described. Use them as a direction rather than a promise: if a bag says chocolate and nuts, expect something comforting; if it says citrus and flowers, expect something lively.'],
    ['batch', 'The batch code', 'Some roasters print a batch or lot code so a bag can be traced back to the roast it came from. Ours goes further: type it into Find my roast and you get the roast curve, who roasted it, the colour reading and the cup score from the next morning, plus a certificate you can print.'],
];

function articlePage(): string {
    const [code] = Object.keys(BATCHES);
    return '<main class="wrap learn"><article class="post" aria-labelledby="post-title"><header class="post-head"><p class="mono muted">Journal · ' + ARTICLE.minutes + ' minute read</p><h1 id="post-title" class="h1 learn-h1">How to read a <span class="serif">coffee bag.</span></h1><p class="learn-lead">' + ARTICLE.standfirst + '</p><p class="post-byline">By the Halden roasting team · <time datetime="' + ARTICLE.published + '">7 December 2026</time></p></header>'
        + '<figure class="post-hero">' + picture(root + 'img/article-bag.jpg', 'A kraft coffee bag with a blank label beside light-roasted beans, a cup of black coffee and a hand grinder on linen', 'photo', '(max-width: 900px) 100vw, 900px', ' fetchpriority="high"') + '</figure>'
        + '<div class="post-body"><p class="post-intro">Most coffee bags tell you the brand and not much else. A good specialty bag carries a small amount of very useful information, and once you know where to look you can read it in ten seconds. Here is the order we read them in, using the back of one of our own bags.</p>'
        + labelFigure()
        + SECTIONS.map(([id, h, t], i) => '<section id="read-' + id + '" class="post-sec" aria-labelledby="read-h-' + id + '"><h2 id="read-h-' + id + '" class="h2 post-h2"><span class="post-num" aria-hidden="true">' + (i + 1) + '</span>' + h + '</h2><p>' + t + '</p></section>').join('')
        + '<section class="post-sec post-flags" aria-labelledby="flags-h"><h2 id="flags-h" class="h3">Three things that should make you pause</h2><ul><li>No roast date, only a best-before.</li><li>"100% Arabica" as the main selling point: most specialty coffee is Arabica, so it says very little.</li><li>A country and nothing more, when the price suggests a specialty coffee.</li></ul></section>'
        + '<p class="post-outro">Try it on the next bag you buy. And if a word on any bag puzzles you, it is probably in <a href="' + href('glossary') + '" data-act="go" data-val="glossary">our glossary</a>. To see the whole story behind one bag, look up batch <button type="button" class="linkbtn post-inline" data-act="batchtry" data-val="' + code + '">' + code + '</button>.</p></div></article>'
        + '<aside class="learn-next"><h2 class="h3">Keep reading</h2><a class="learn-next-link" href="' + href('growers') + '" data-act="go" data-val="growers">Meet the growers</a><a class="learn-next-link" href="' + href('glossary') + '" data-act="go" data-val="glossary">The coffee glossary</a></aside></main>';
}

// ---------------------------------------------------------------------------
// Structured data for these pages
// ---------------------------------------------------------------------------
const crumbs = (items: [string, string][]) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) });

registerLd('growers', (url) => [
    { "@type": "CollectionPage", "@id": url, url, name: 'The growers behind our coffee', isPartOf: { "@type": "WebSite", url: SITE_URL }, publisher: { "@id": SITE_URL + "#org" },
        mainEntity: { "@type": "ItemList", itemListElement: COFFEE_IDS.map((id, i) => ({ "@type": "ListItem", position: i + 1, url: url + '#grower-' + id, item: { "@type": "Place", name: ORIGINS[id].region + ', ' + ORIGINS[id].country, description: GROWERS[id].lead, geo: { "@type": "GeoCoordinates", latitude: ORIGINS[id].lat, longitude: ORIGINS[id].lon }, image: SITE_URL + GROWERS[id].img } })) } },
    crumbs([['Home', SITE_URL], ['Growers', url]]),
]);
registerLd('glossary', (url) => [
    { "@type": "DefinedTermSet", "@id": url + '#terms', url, name: 'Halden coffee glossary', description: 'Every coffee term used on the Halden site, explained in plain English.', hasDefinedTerm: glossaryEntries().map((e) => ({ "@type": "DefinedTerm", "@id": url + '#term-' + e.id, name: e.word, description: e.text, url: url + '#term-' + e.id, inDefinedTermSet: url + '#terms' })) },
    crumbs([['Home', SITE_URL], ['Glossary', url]]),
]);
registerLd('article', (url) => [
    { "@type": "Article", "@id": url + '#article', mainEntityOfPage: url, headline: ARTICLE.title, description: ARTICLE.standfirst, image: [SITE_URL + 'img/article-bag.jpg'], datePublished: ARTICLE.published, dateModified: ARTICLE.published, author: { "@type": "Organization", name: 'The Halden roasting team', url: SITE_URL + 'about/' }, publisher: { "@id": SITE_URL + "#org" }, about: SECTIONS.map(([, h]) => h), timeRequired: 'PT' + ARTICLE.minutes + 'M', inLanguage: 'en-GB' },
    crumbs([['Home', SITE_URL], [ARTICLE.title, url]]),
]);

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { growers: growersPage, glossary: glossaryPage, article: articlePage };

