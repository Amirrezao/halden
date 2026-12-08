/**
 * The taste quiz on the home page: four questions, one at a time, then a best match
 * drawn as a radar chart against your own taste, with a link to share the result.
 */
import { COFFEES } from '../core/catalogue.ts';
import { onFieldChange, onFormSubmit, registerActions } from '../core/events.ts';
import { money } from '../core/format.ts';
import { reducedMotion } from '../core/preferences.ts';
import { onRendered } from '../core/render.ts';
import { href } from '../core/routing.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import { answerLabel, answersCode, answersFromCode, closestAxes, COFFEE_PROFILE, QUESTIONS, ranked, reasonFor, TASTE_AXES, tasteProfile, validAnswers, type Answers, type Profile } from '../core/taste.ts';
import type { CoffeeId } from '../core/types.ts';
import { coffeeVars } from '../core/ui.ts';
import { noteQuiz } from '../core/for-you.ts';

const RESULT = QUESTIONS.length;
let quizError = '';
let shareNote = '';
let fromSharedLink = false;

// A shared link (?taste=filter-floral-black-bright) opens straight on that result.
const shared = typeof location !== 'undefined' ? answersFromCode(new URLSearchParams(location.search).get('taste')) : null;
if (shared) {
    Object.assign(state, shared, { qStep: RESULT });
    fromSharedLink = true;
    let scrolled = false;
    onRendered(() => {
        if (scrolled || state.route !== 'home') return;
        scrolled = true;
        const go = () => document.getElementById('match')?.scrollIntoView({ block: 'start' });
        requestAnimationFrame(go);
        // Pictures above the quiz can still push it down while they load.
        if (document.readyState !== 'complete') window.addEventListener('load', () => setTimeout(go, 60), { once: true });
    });
}

function answers(): Partial<Answers> {
    return { q1: state.q1, q2: state.q2, q3: state.q3, q4: state.q4 };
}

// ---------------------------------------------------------------------------
// Radar chart
// ---------------------------------------------------------------------------
const CX = 180;
const CY = 168;
const R = 108;

function point(value: number, i: number, radius = R): [number, number] {
    const angle = (-90 + i * 72) * Math.PI / 180;
    return [CX + Math.cos(angle) * radius * value / 100, CY + Math.sin(angle) * radius * value / 100];
}

function shape(profile: Profile): string {
    return 'M' + profile.map((v, i) => point(Math.max(v, 4), i).map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z';
}

/** A path whose shape can glide between answers where the browser animates `d`. */
function morphPath(cls: string, d: string, extra = ''): string {
    return '<path class="' + cls + '" d="' + d + '" style="d:path(\'' + d + '\')"' + extra + '/>';
}

function radarSvg(you: Profile, coffee: CoffeeId | null, titleId: string): string {
    const rings = [25, 50, 75, 100].map((v) => '<path d="' + shape([v, v, v, v, v]) + '" fill="none" stroke="currentColor" stroke-opacity="' + (v === 100 ? '.28' : '.12') + '"/>').join('');
    const spokes = TASTE_AXES.map((_, i) => {
        const [x, y] = point(100, i);
        return '<line x1="' + CX + '" y1="' + CY + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="currentColor" stroke-opacity=".12"/>';
    }).join('');
    const labels = TASTE_AXES.map((name, i) => {
        const [x, y] = point(100, i, R + 20);
        const cos = Math.cos((-90 + i * 72) * Math.PI / 180);
        const anchor = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle';
        return '<text x="' + x.toFixed(1) + '" y="' + (y + (i === 0 ? -2 : 5)).toFixed(1) + '" text-anchor="' + anchor + '" font-size="13" font-weight="600" fill="currentColor">' + name + '</text>';
    }).join('');
    const theirs = coffee ? morphPath('tq-them', shape(COFFEE_PROFILE[coffee]), ' fill="var(--c)" fill-opacity=".26" stroke="var(--c)" stroke-width="2.5" stroke-linejoin="round"') : '';
    const mine = morphPath('tq-you', shape(you), coffee ? ' fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="6 5" stroke-linejoin="round"' : ' fill="' + ACCENT + '" fill-opacity=".18" stroke="' + ACCENT + '" stroke-width="2.5" stroke-linejoin="round"');
    return '<svg class="tq-radar" viewBox="-30 0 420 330" role="img" aria-labelledby="' + titleId + '" focusable="false">' + rings + spokes + theirs + mine + labels + '</svg>';
}

function summaryText(you: Profile, coffee: CoffeeId | null): string {
    return TASTE_AXES.map((name, i) => name + ' ' + (coffee ? 'you ' + you[i] + ', ' + COFFEES[coffee].name + ' ' + COFFEE_PROFILE[coffee][i] : you[i])).join('; ') + '.';
}

function radarTable(you: Profile, coffee: CoffeeId): string {
    return '<details class="tq-table"><summary>Show the chart as a table</summary><table><caption class="sr">Your taste and ' + COFFEES[coffee].name + ', out of 100</caption><thead><tr><th scope="col">Taste</th><th scope="col">You</th><th scope="col">' + COFFEES[coffee].name + '</th></tr></thead><tbody>' + TASTE_AXES.map((name, i) => '<tr><th scope="row">' + name + '</th><td>' + you[i] + '</td><td>' + COFFEE_PROFILE[coffee][i] + '</td></tr>').join('') + '</tbody></table></details>';
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------
function progress(step: number): string {
    return '<ol class="tq-progress" aria-hidden="true">' + QUESTIONS.map((_, i) => '<li class="' + (i < step ? 'done' : i === step ? 'on' : '') + '"></li>').join('') + '</ol>';
}

function questionStep(step: number): string {
    const q = QUESTIONS[step];
    const current = state[q.key];
    const options = q.options.map((o) => '<label class="chip tq-opt"><input type="radio" name="tq-' + q.key + '" value="' + o.id + '" data-quiz="' + q.key + '"' + (current === o.id ? ' checked' : '') + (quizError ? ' aria-describedby="tq-err"' : '') + '>' + o.label + '</label>').join('');
    const back = step > 0 ? '<button type="button" class="btn btn-ghost" data-act="quizback">Back</button>' : '';
    return '<form data-form="quiz" data-key="tq-step-' + step + '" class="tq-form" novalidate>' + progress(step)
        + '<fieldset class="tq-step"' + (quizError ? ' aria-invalid="true"' : '') + '><legend class="tq-legend"><span class="mono muted">Question ' + (step + 1) + ' of ' + QUESTIONS.length + '</span><span id="tq-q" class="tq-q" tabindex="-1">' + q.text + '</span></legend>'
        + '<p class="tq-hint">' + q.hint + '</p>'
        + '<p id="tq-err" class="tq-err" aria-live="polite">' + quizError + '</p>'
        + '<div class="tq-options">' + options + '</div></fieldset>'
        + '<div class="tq-nav">' + back + '<button type="submit" class="btn btn-light">' + (step === RESULT - 1 ? 'See my match' : 'Continue') + '</button></div></form>';
}

function answersList(a: Answers): string {
    return '<dl class="tq-answers">' + QUESTIONS.map((q, i) => '<div><dt class="mono muted">' + q.text + '</dt><dd><span>' + answerLabel(q.key, a[q.key]) + '</span><button type="button" class="linkbtn" data-act="quizgo" data-val="' + i + '">Change<span class="sr"> your answer to: ' + q.text + '</span></button></dd></div>').join('') + '</dl>';
}

function resultLeft(a: Answers, list: { id: CoffeeId; score: number }[]): string {
    const others = list.slice(1, 3).map(({ id, score }) => {
        const c = COFFEES[id];
        return '<li class="tq-other"><a class="tile" href="' + href('product', id) + '" data-act="open" data-id="' + id + '" aria-label="View ' + c.name + '" style="width:56px;flex:none;border-radius:14px;overflow:hidden"><span class="art a' + c.art.slice(1) + '" style="display:block;width:56px;height:56px;border-radius:14px"></span></a><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><strong style="font-size:17px;letter-spacing:-.02em">' + c.name + '</strong><span class="serif" style="font-size:16px;line-height:1.15;color:var(--sand-400)">' + c.notes + '</span></span><span class="mono" style="letter-spacing:0;flex:none;color:var(--sand-400)">' + score + '%</span></li>';
    }).join('');
    return (fromSharedLink ? '<p class="tq-shared">Someone shared this match with you. Change any answer to make it yours.</p>' : '')
        + '<div style="display:flex;flex-direction:column;gap:10px"><h3 class="mono muted" style="margin:0;font-weight:500">Your answers</h3>' + answersList(a) + '</div>'
        + '<div style="display:flex;flex-direction:column;gap:10px;padding-top:22px;border-top:1px solid oklch(95.55% 0.0099 87.47 / .25)"><h3 class="mono muted" style="margin:0;font-weight:500">Also worth a try</h3><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px">' + others + '</ul></div>'
        + '<div class="tq-share"><button type="button" class="btn btn-light" data-act="quizshare">Share my match</button><button type="button" class="btn btn-ghost" data-act="quizagain">Start again</button><p class="tq-note" role="status">' + shareNote + '</p></div>';
}

function resultCard(a: Answers, best: { id: CoffeeId; score: number }): string {
    const c = COFFEES[best.id];
    const you = tasteProfile(a);
    const near = closestAxes(best.id, a);
    return '<div class="tq-result" style="' + coffeeVars(best.id) + '"><div class="tq-head"><span aria-hidden="true" class="art a' + c.art.slice(1) + '" style="width:88px;height:88px;border-radius:20px;flex:none"></span><div style="min-width:0;display:flex;flex-direction:column;gap:6px"><span class="mono muted">Your best match · ' + best.score + '%</span><h3 id="tq-result" tabindex="-1" class="tq-name">' + c.name + '</h3><p class="serif" style="margin:0;font-size:21px;line-height:1.2">' + c.notes + '</p></div></div>'
        + '<p style="margin:0;font-size:16px">' + reasonFor(best.id, a) + ' Closest to you on ' + near[0] + ' and ' + near[1] + '.</p>'
        + '<figure class="tq-figure">' + radarSvg(you, best.id, 'tq-chart-t') + '<figcaption><span id="tq-chart-t" class="sr">Radar chart. ' + summaryText(you, best.id) + '</span><span class="tq-legend-row" aria-hidden="true"><span><i class="tq-key you"></i>Your taste</span><span><i class="tq-key them"></i>' + c.name + '</span></span></figcaption></figure>'
        + radarTable(you, best.id)
        + '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn btn-acc" data-act="recadd" data-id="' + best.id + '" style="background:' + ACCENT + ';min-height:48px;padding:0 22px;font-size:15px">Add to bag, ' + money(c.price) + '</button><button type="button" class="btn btn-ghost" data-act="open" data-id="' + best.id + '" style="min-height:48px;padding:0 22px;font-size:15px;color:var(--ink);border-color:oklch(18.14% 0.0090 59.04 / .3)">Details</button></div></div>';
}

function previewCard(): string {
    const you = tasteProfile(answers());
    const answered = QUESTIONS.filter((q) => state[q.key]).length;
    return '<div class="tq-preview"><span class="mono muted">Your taste so far · ' + answered + ' of ' + QUESTIONS.length + '</span><figure class="tq-figure">' + radarSvg(you, null, 'tq-prev-t') + '<figcaption id="tq-prev-t" class="sr">Radar chart of your taste so far. ' + summaryText(you, null) + '</figcaption></figure><p class="muted" style="margin:0;font-size:15px">Each answer reshapes your taste. At the end we lay it over all four coffees and show the closest.</p></div>';
}

export function matchQuiz(): string {
    const step = Math.min(state.qStep, RESULT);
    const a = answers();
    const done = step === RESULT && validAnswers(a);
    const list = done ? ranked(a as Answers) : [];
    if (done && !fromSharedLink) noteQuiz(answersCode(a as Answers));
    const left = done ? resultLeft(a as Answers, list) : questionStep(Math.min(step, RESULT - 1));
    const right = done ? resultCard(a as Answers, list[0]) : previewCard();
    return '<section id="match" style="padding:0 clamp(10px,3vw,32px)"><div class="dark tq" style="max-width:1320px;margin:0 auto;border-radius:36px;padding:clamp(32px,6vw,80px) clamp(22px,5vw,72px);display:flex;flex-wrap:wrap;align-items:stretch;gap:44px 64px"><div class="tq-left" style="flex:1.2 1 400px;min-width:0;display:flex;flex-direction:column;gap:26px"><p class="mono muted" style="margin:0">Find yours</p><h2 class="h2">Four questions. <span class="serif">One match.</span></h2>' + left + '</div><div class="on-paper tq-card" style="flex:1 1 360px;min-width:0;background:var(--surface-paper);color:var(--ink);border-radius:28px;padding:clamp(18px,2.6vw,28px)">' + right + '</div></div></section>';
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------
function focusSoon(id: string): void {
    requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: false }));
}

function goTo(step: number): void {
    quizError = '';
    shareNote = '';
    setState({ qStep: step });
    focusSoon(step === RESULT ? 'tq-result' : 'tq-q');
}

onFieldChange('data-quiz', (input, key) => {
    quizError = '';
    setState({ [key]: input.value } as Partial<typeof state>);
});

onFormSubmit('quiz', () => {
    const q = QUESTIONS[state.qStep];
    if (!q) return;
    if (!state[q.key]) {
        quizError = 'Choose an answer to carry on.';
        setState({});
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>('[data-quiz="' + q.key + '"]')?.focus());
        return;
    }
    goTo(state.qStep + 1);
});

function shareUrl(a: Answers): string {
    const url = new URL(href('home'), location.href);
    url.search = '?taste=' + answersCode(a);
    url.hash = 'match';
    return url.href;
}

async function share(): Promise<void> {
    const a = answers();
    if (!validAnswers(a)) return;
    const url = shareUrl(a);
    const best = COFFEES[ranked(a)[0].id];
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    try {
        if (touch && typeof navigator.share === 'function') {
            await navigator.share({ title: 'My Halden match: ' + best.name, text: 'My coffee match is ' + best.name + '. Find yours:', url });
            shareNote = '';
        }
        else {
            await navigator.clipboard.writeText(url);
            shareNote = 'Link copied. Anyone who opens it sees this match.';
        }
    }
    catch (error) {
        // Closing the share sheet is not an error worth showing.
        shareNote = error instanceof DOMException && error.name === 'AbortError' ? '' : 'Copy this link: ' + url;
    }
    setState({});
}

registerActions({
    quizback: () => goTo(Math.max(0, state.qStep - 1)),
    quizgo: ({ val }) => {
        fromSharedLink = false;
        goTo(parseInt(val, 10));
    },
    quizagain: () => {
        fromSharedLink = false;
        quizError = '';
        shareNote = '';
        setState({ q1: '', q2: '', q3: '', q4: '', qStep: 0 });
        focusSoon('tq-q');
        if (!reducedMotion()) document.getElementById('match')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    quizshare: () => {
        void share();
    },
});
