/**
 * From cherry to cup: the scroll story on the home page.
 *
 * Five steps follow one real batch, HB-0114 Guji Natural, from the tree to the
 * cup. On wide screens a sticky stage changes picture as each step scrolls past;
 * in the sea crossing a day counter climbs as you scroll. Everything is plain, ordered text first: without scroll-driven
 * animation, or with reduced motion, it reads as a simple illustrated list.
 */
import { root } from '../core/routing.ts';
import { ORIGINS } from '../core/origins.ts';
import { picture } from '../core/ui.ts';

interface StoryStep { img: string; where: string; title: string; text: string; alt: string; fact: string }

const GUJI = ORIGINS.c1;

const STORY_STEPS: StoryStep[] = [
    { img: 'img/story-1.jpg', where: 'On the farm', title: 'Picked ripe', text: 'Only deep red cherries, picked by hand over several passes of the same tree.', alt: "A farmer's hand picking a ripe red coffee cherry from the branch", fact: 'Guji, Ethiopia · picked ' + GUJI.harvest.toLowerCase() },
    { img: 'img/story-2.jpg', where: 'At origin', title: 'Dried in the sun', text: 'Washed, natural or pulped natural. The method shapes flavour as much as the roast does.', alt: 'Coffee drying on raised beds, raked by hand, with green hills behind', fact: 'Natural process · whole cherries dried on raised beds, turned by hand' },
    { img: 'img/story-ship.jpg', where: 'At sea', title: 'Sealed and shipped', text: 'Green coffee crosses the sea in jute sacks with a sealed liner inside that keeps the damp out. From Colombia it takes about 25 days. From Ethiopia, about 40.', alt: 'A container ship stacked with containers crossing a calm sea at sunrise', fact: GUJI.port + ' to the UK · about ' + GUJI.seaDays + ' days at sea' },
    { img: 'img/story-3.jpg', where: 'In our roastery', title: 'Roasted light', text: 'Small batches, twice a week, taken just far enough to bring out the sweetness.', alt: 'Freshly roasted beans pouring from the drum roaster into the cooling tray', fact: 'Batch HB-0114 · 9 min 12 s, first crack at 7 min 35 s' },
    { img: 'img/story-4.jpg', where: 'In your cup', title: 'Rested, then yours', text: 'Out the door within 48 hours of roasting. Best in the cup from day 7 to day 30.', alt: 'Two hands holding a speckled ceramic cup of black coffee', fact: 'Rest 7 days · best until day 30' },
];

const COUNT = STORY_STEPS.length;
const two = (n: number) => (n < 10 ? '0' : '') + n;

function stageLayer(step: StoryStep, index: number): string {
    const tag = '<span class="glass mono story-tag">' + two(index + 1) + ' / ' + two(COUNT) + ' · ' + step.where + '</span>';
    // The sea step counts the days of the crossing as it scrolls past.
    const days = index === 2 ? '<p class="sea-days mono" aria-hidden="true"><span class="sea-day"></span> days at sea</p>' : '';
    return '<div class="story-layer s' + (index + 1) + (days ? ' sea-layer' : '') + '">' + picture(root + step.img, step.alt, '', '(max-width: 900px) 100vw, 45vw') + tag + days + '</div>';
}

function listStep(step: StoryStep, index: number): string {
    const inline = picture(root + step.img, step.alt, 'story-inline', '100vw');
    return '<li class="story-step">' + inline
        + '<span class="mono" style="color:var(--accent-text)">' + two(index + 1) + ' · ' + step.where + '</span>'
        + '<h3 class="h2" style="font-size:clamp(34px,4vw,60px)">' + step.title + '</h3>'
        + '<p class="muted" style="margin:0;max-width:26em;font-size:clamp(17px,1.4vw,20px)">' + step.text + '</p>'
        + '<p class="story-fact mono">' + step.fact + '</p></li>';
}

export function storySection(): string {
    const layers = STORY_STEPS.map(stageLayer).join('');
    const bars = STORY_STEPS.map((_, i) => '<span class="story-seg g' + (i + 1) + '"><span></span></span>').join('');
    const steps = STORY_STEPS.map(listStep).join('');
    return '<section class="wrap story" aria-labelledby="story-title" style="padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:24px">'
        + '<div class="rv" style="display:flex;flex-direction:column;gap:12px"><p class="mono muted" style="margin:0">From cherry to cup · one batch, HB-0114</p><h2 id="story-title" class="h2">Five steps. <span class="serif" style="color:var(--accent-text)">No shortcuts.</span></h2></div>'
        + '<div class="story-grid"><div class="story-stage" aria-hidden="true">' + layers + '<span class="story-bar">' + bars + '</span></div>'
        + '<ol class="story-list">' + steps + '</ol></div>'
        + '<p class="muted" style="margin:0;font-size:15px">Look up the full roast of this batch on <a href="' + root + 'find-my-roast/" data-act="batchtry" data-val="HB-0114">Find my roast</a>.</p></section>';
}
