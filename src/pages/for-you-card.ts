/** The "Picked for you" card on the shop page: an invitation when off, a pick with its reasons when on. */
import { addToCart } from '../core/cart.ts';
import { COFFEES, COFFEE_IDS } from '../core/catalogue.ts';
import { registerActions } from '../core/events.ts';
import { forgetForYou, forYouMemory, forYouOn, forYouPick, turnOnForYou } from '../core/for-you.ts';
import { money, shortDate } from '../core/format.ts';
import { flyToBag } from '../core/navigation.ts';
import { href } from '../core/routing.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import { onRendered } from '../core/render.ts';
import { answerLabel, answersFromCode } from '../core/taste.ts';
import { coffeeVars } from '../core/ui.ts';

let note = '';
// A status line belongs to the moment it was said: leaving the shop clears it.
onRendered(() => {
    if (state.route !== 'shop') note = '';
});

function remembered(): string {
    const m = forYouMemory();
    if (!m) return '';
    const items: string[] = [];
    for (const id of COFFEE_IDS) {
        if (m.views[id]) items.push('Looked at ' + COFFEES[id].name + ': ' + m.views[id] + (m.views[id] === 1 ? ' time' : ' times'));
        if (m.adds[id]) items.push('Added ' + COFFEES[id].name + ' to the bag: ' + m.adds[id] + (m.adds[id] === 1 ? ' time' : ' times'));
    }
    const quiz = answersFromCode(m.quiz);
    if (quiz) items.push('Taste quiz: ' + [answerLabel('q1', quiz.q1), answerLabel('q2', quiz.q2), answerLabel('q3', quiz.q3), answerLabel('q4', quiz.q4)].join(', ').toLowerCase());
    return '<details class="fy-memory"><summary>What this device remembers</summary><p class="muted" style="margin:0;font-size:14px">Kept in this browser since ' + shortDate(new Date(m.since + 'T12:00:00')) + '. Nothing here is sent to us or anyone else.</p>'
        + (items.length ? '<ul>' + items.map((t) => '<li>' + t + '</li>').join('') + '</ul>' : '<p style="margin:0">Nothing yet.</p>')
        + '<button type="button" class="btn btn-ghost" data-act="fyforget">Forget all of it and turn off</button></details>';
}

export function forYouCard(): string {
    if (!forYouOn()) {
        return '<section class="card fy fy-off" aria-labelledby="fy-title" data-key="fy"><div class="fy-copy"><span class="mono muted">Picked for you · optional</span><h2 id="fy-title" class="h3">Picks that stay on your device.</h2><p class="muted" style="margin:0">Turn this on and this browser remembers which coffees you look at, what you add to your bag and what your taste quiz said, then suggests one to try. It is kept here only, never sent anywhere, and you can see it or forget it at any time.</p></div><button type="button" class="btn btn-ink" data-act="fyon">Turn on picks for me</button>' + (note ? '<p class="fy-note" role="status">' + note + '</p>' : '<p class="fy-note" role="status"></p>') + '</section>';
    }
    const pick = forYouPick();
    if (!pick) {
        return '<section class="card fy" aria-labelledby="fy-title" data-key="fy"><div class="fy-copy"><span class="mono muted">Picked for you · on this device</span><h2 id="fy-title" class="h3">Nothing to go on yet.</h2><p class="muted" style="margin:0">Open a coffee or two, or take the taste quiz on the home page, and a pick will appear here.</p></div><p class="fy-note" role="status">' + note + '</p>' + remembered() + '</section>';
    }
    const c = COFFEES[pick.id];
    return '<section class="card fy" aria-labelledby="fy-title" data-key="fy" style="' + coffeeVars(pick.id) + '"><a class="tile fy-art" href="' + href('product', pick.id) + '" data-act="open" data-id="' + pick.id + '" aria-label="View ' + c.name + '"><span class="art a' + c.art.slice(1) + '"></span></a><div class="fy-copy"><span class="mono muted">Picked for you · on this device</span><h2 id="fy-title" class="h3 fy-name">' + c.name + '</h2><p class="serif" style="margin:0;font-size:20px">' + c.notes + '</p>'
        + '<div><h3 class="mono muted" style="margin:0 0 6px;font-weight:500">Why this one</h3><ul class="fy-why">' + pick.reasons.map((r) => '<li>' + r + '</li>').join('') + '</ul></div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn btn-acc" data-act="fyadd" data-id="' + pick.id + '" style="background:' + ACCENT + ';min-height:48px">Add, ' + money(c.price) + '</button><button type="button" class="btn btn-ghost" data-act="open" data-id="' + pick.id + '" style="min-height:48px">Details</button></div><p class="fy-note" role="status">' + note + '</p>' + remembered() + '</div></section>';
}

registerActions({
    fyon: () => {
        turnOnForYou();
        note = 'On. This browser will remember what you look at, from now on.';
        setState({});
    },
    fyforget: () => {
        forgetForYou();
        note = 'Forgotten. Nothing about your visits is kept on this device now.';
        setState({});
        requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-act="fyon"]')?.focus());
    },
    fyadd: ({ el, id }) => {
        const rect = el.getBoundingClientRect();
        addToCart(id, '250', 'Whole bean', false, 1);
        note = '';
        flyToBag({ getBoundingClientRect: () => rect });
    },
});
