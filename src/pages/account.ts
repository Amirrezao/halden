/** Subscription page: plan, deliveries, ratings, recommendations and rewards. */
import { unitPrice } from '../core/cart.ts';
import { COFFEES, COFFEE_IDS, FLAVOUR_SCORES } from '../core/catalogue.ts';
import { registerActions } from '../core/events.ts';
import { href } from '../core/routing.ts';
import { addDays, escapeHtml, money, nextRoastDate, shortDate } from '../core/format.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import type { CoffeeId, Route, TasteKey, TasteScores } from '../core/types.ts';
import { bagMaths, freqText, planBuilder, sizeText } from './sub-builder.ts';
import { closeDialog, openDialog } from '../core/dialog.ts';

// ---------------------------------------------------------------------------
// Account page
// ---------------------------------------------------------------------------
function starButtons(id: CoffeeId) {
    const rating = state.ratings[id] || 0;
    let html = "";
    for (let star = 1;star <= 5;star++) {
        html += '<button type="button" class="star" data-act="rate" data-val="' + id + ":" + star + '" aria-label="' + star + " star" + (star > 1 ? "s" : "") + '" aria-pressed="' + (rating === star) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="' + (star <= rating ? ACCENT : "none") + '" stroke="' + (star <= rating ? ACCENT : "#8C8178") + '" stroke-width="1.6" stroke-linejoin="round"></path></svg></button>';
    }
    return html;
}
export function accountPage() {
    const sub = state.sub;
    const coffee = COFFEES[sub.id];
    const price = unitPrice(sub.id, sub.size, true);
    const firstRoast = nextRoastDate();
    const roastDates = [];
    for (let week = 0;week < 4;week++) {
        roastDates.push(addDays(firstRoast, week * 7 * sub.freq));
    }
    const nextIndex = sub.skip ? 1 : 0;
    const status = sub.cancelled ? "Cancelled" : sub.paused ? "Paused" : "Active";
    const nextText = sub.cancelled ? "None. Your subscription is cancelled; nothing more will be sent or charged." : sub.paused ? "Paused. No deliveries until you resume." : "Roasted " + shortDate(roastDates[nextIndex]) + ", arrives by " + shortDate(addDays(roastDates[nextIndex], 2)) + ".";
    const maths = bagMaths(sub);
    const nextDelivery = shortDate(roastDates[nextIndex]);
    const daysLeft = Math.max(0, Math.ceil((roastDates[nextIndex].getTime() - Date.now()) / 864e5));
    const cycle = Math.min(1, Math.max(0, 1 - daysLeft / (sub.freq * 7 * (sub.skip ? 2 : 1))));
    const countdown = sub.cancelled || sub.paused ? '' : '<div class="sub-count"><span class="sub-count-num">' + (daysLeft === 0 ? 'Roasting today' : daysLeft === 1 ? 'Roasts tomorrow' : 'Roasts in ' + daysLeft + ' days') + '</span><span class="sub-count-bar" aria-hidden="true"><i style="width:' + Math.round(cycle * 100) + '%"></i></span></div>';
    const upcoming = sub.cancelled ? '<li class="muted" style="padding:12px 0;border-top:1px solid var(--rule)">Nothing is scheduled.</li>' : roastDates.slice(0, 3).map((date, index) => {
        const isSkipped = sub.skip && index === 0;
        return '<li style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--rule)' + (sub.paused || sub.cancelled ? ";opacity:.45" : "") + '"><span style="display:flex;flex-direction:column"><strong' + (isSkipped ? ' style="text-decoration:line-through"' : "") + ">" + shortDate(date) + '</strong><span class="muted" style="font-size:14px">' + (isSkipped ? "Skipped" : coffee.name + ", " + (sub.size === "1000" ? "1 kg" : "250 g")) + '</span></span><span style="font-weight:600' + (isSkipped ? ";text-decoration:line-through" : "") + '">' + money(price) + "</span></li>";
    }).join("");
    const ratingRows = [{ id: "c3", when: "3 weeks ago" }, { id: "c2", when: "5 weeks ago" }].map((item) => {
        const coffee = COFFEES[item.id];
        const rating = state.ratings[item.id] || 0;
        const note = rating ? rating >= 4 ? "Noted. Picked for you, above, has just updated." : "Thanks. We will steer away from coffees like this one." : "How was it? Your rating shapes what we suggest next.";
        return '<li class="card" style="padding:14px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px"><span aria-hidden="true" class="art a' + coffee.art.slice(1) + '" style="width:72px;height:72px;border-radius:16px;flex:none"></span><span style="flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:2px"><strong style="font-size:19px">' + coffee.name + '</strong><span class="muted" style="font-size:14px">Delivered ' + item.when + '</span><span aria-live="polite" style="font-size:14px">' + note + '</span></span><span role="group" aria-label="Rate ' + coffee.name + '" style="display:flex">' + starButtons(item.id) + "</span></li>";
    }).join("");
    return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px"><p class="mono muted" style="margin:0">Your account</p><h1 class="h1" style="font-size:clamp(48px,7vw,104px)">Your <span class="serif">subscription.</span></h1></div><p role="note" style="margin:0;padding:14px 18px;border-radius:16px;background:var(--espresso);color:var(--paper);font-size:15px">Demo account for a concept brand. Changes are kept only until you close this tab.</p><p id="sub-status" tabindex="-1" aria-live="polite" style="margin:0;min-height:24px;font-weight:600;color:var(--success);outline:none">' + escapeHtml(state.subMsg) + '</p><div class="acc-grid"><div class="card" style="padding:12px;display:flex;flex-wrap:wrap;gap:20px 28px"><span aria-hidden="true" class="art a' + coffee.art.slice(1) + '" style="flex:1 1 220px;min-height:260px;border-radius:20px"></span><div style="flex:1.3 1 260px;min-width:0;padding:12px;display:flex;flex-direction:column;gap:12px"><span class="mono" style="display:inline-flex;align-self:flex-start;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:' + (sub.paused || sub.cancelled ? "var(--track)" : "var(--success-soft)") + ";color:" + (sub.paused || sub.cancelled ? "var(--muted)" : "var(--success)") + '"><i style="width:8px;height:8px;border-radius:50%;background:currentColor;display:inline-block"></i>' + status + '</span><h2 class="h2" style="font-size:clamp(34px,3.6vw,52px)">' + coffee.name + '</h2><p class="muted" style="margin:0">' + sizeText(sub.size) + " \xB7 " + sub.grind + " \xB7 " + freqText(sub.freq) + '</p><p style="margin:0;font-size:17px"><strong>Next delivery:</strong> ' + nextText + '</p>' + countdown + '<p class="sb-maths ' + maths.fit + '">At ' + sub.cups + (sub.cups === 1 ? ' cup' : ' cups') + ' a day. ' + maths.text + (maths.fit !== 'right' ? ' <button type="button" class="linkbtn" data-act="subfix" data-val="' + maths.suggested + '">Switch to ' + freqText(maths.suggested) + '</button>' : '') + '</p><p style="margin:0"><span style="font-size:28px;font-weight:700;letter-spacing:-.03em">' + money(price) + '</span><span class="muted"> per delivery, 15% off</span></p><div style="margin-top:auto;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding-top:8px">' + (sub.cancelled ? '<button type="button" class="btn btn-ink" data-act="substart">Start a new plan</button>' : '<button type="button" class="btn btn-ink" data-act="subskip" ' + (sub.paused ? "disabled" : "") + ">" + (sub.skip ? "Undo skip" : "Skip next delivery") + '</button><button type="button" class="btn btn-ghost" data-act="subpause">' + (sub.paused ? "Resume" : "Pause") + '</button><button type="button" class="linkbtn" data-act="subcancelask" aria-haspopup="dialog">Cancel subscription</button>') + '</div></div></div><aside class="card" aria-label="Upcoming deliveries" style="padding:26px;display:flex;flex-direction:column;gap:6px"><h2 class="h3" style="margin-bottom:8px">Coming up</h2><ul style="margin:0;padding:0;list-style:none">' + upcoming + "</ul></aside></div>" + pickedForYou() + planBuilder() + '<section aria-labelledby="rate-title" style="display:flex;flex-direction:column;gap:14px"><h2 id="rate-title" class="h3">Rate your last bags</h2><ul style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:12px">' + ratingRows + "</ul></section>" + rewardsSection() + cancelDialog(nextDelivery) + "</main>";
}

/** Cancelling takes one confirmation, worded plainly; pausing is offered beside it, not instead of it. */
function cancelDialog(nextDelivery: string): string {
    return '<dialog id="cancel-dlg" class="dlg" closedby="any" aria-labelledby="cancel-title" aria-describedby="cancel-desc" data-key="cancel-dlg"><h2 id="cancel-title" class="h3">Cancel your subscription?</h2><p id="cancel-desc" style="margin:0">Your delivery on ' + nextDelivery + ' will not be sent and nothing more will be charged. You can start a new plan whenever you like.</p><p class="muted" style="margin:0;font-size:15px">Only need a break? You can pause instead and pick up where you left off.</p><div class="dlg-actions"><button type="button" class="btn btn-danger" data-act="subcancel">Cancel subscription</button><button type="button" class="btn btn-ghost" data-act="subcancelpause">Pause instead</button><button type="button" class="btn btn-ghost" data-act="dlgclose" data-val="cancel-dlg" autofocus>Keep it</button></div></dialog>';
}

registerActions({
    subskip: () => {
        state.sub.skip = !state.sub.skip;
        setState({ subMsg: state.sub.skip ? "Next delivery skipped. Nothing will be charged for it." : "Skip undone. Your next delivery is back on." });
    },
    subpause: () => {
        state.sub.paused = !state.sub.paused;
        setState({ subMsg: state.sub.paused ? "Subscription paused. Resume whenever you like." : "Welcome back. Your subscription is active again." });
    },
    subswap: ({ val }) => {
        state.sub.id = val;
        state.subDraft = null;
        setState({ subMsg: "Swapped. Your next bag will be " + COFFEES[val].name + "." });
    },
    subfix: ({ val }) => {
        state.sub.freq = parseInt(val, 10);
        state.subDraft = null;
        setState({ subMsg: "Delivery " + freqText(state.sub.freq) + " from now on, to match how much you drink." });
    },
    substart: () => {
        state.subDraft = null;
        setState({ subStep: 0 });
        document.getElementById("plan")?.scrollIntoView({ block: "start", behavior: "smooth" });
        requestAnimationFrame(() => document.getElementById("sb-q")?.focus({ preventScroll: true }));
    },
    subcancelask: () => {
        openDialog("cancel-dlg");
    },
    subcancel: () => {
        closeDialog("cancel-dlg");
        state.sub.cancelled = true;
        state.sub.paused = false;
        state.sub.skip = false;
        state.subDraft = null;
        setState({ subMsg: "Subscription cancelled. Nothing more will be sent or charged." });
        requestAnimationFrame(() => document.getElementById("sub-status")?.focus());
    },
    subcancelpause: () => {
        closeDialog("cancel-dlg");
        state.sub.paused = true;
        setState({ subMsg: "Subscription paused instead. Resume whenever you like." });
        requestAnimationFrame(() => document.getElementById("sub-status")?.focus());
    },
    dlgclose: ({ val }) => {
        closeDialog(val);
    },
    rate: ({ val }) => {
        const parts = val.split(":");
        const isNew = !state.ratings[parts[0]];
        state.ratings[parts[0]] = parseInt(parts[1], 10);
        if (isNew) {
            state.points += 25;
        }
        setState({ subMsg: isNew ? "+25 points for rating " + COFFEES[parts[0]].name + "." : "Rating updated." });
    },
    redeem: ({ val }) => {
        const reward = REWARDS.filter((reward) => reward.id === val)[0];
        if (reward && state.points >= reward.cost && !state.redeemed[val]) {
            state.points -= reward.cost;
            state.redeemed[val] = "HAL-" + val.toUpperCase() + "-" + (100 + Math.floor(Math.random() * 900));
            setState({ subMsg: reward.label + " redeemed. Your code is " + state.redeemed[val] + "." });
        }
    },
    refcopy: () => {
        // The invite is this shop's own address with a referral tag, so it always opens here.
        const link = new URL(href("home"), location.href);
        link.searchParams.set("ref", "invite");
        const done = () => {
            setState({ refCopied: true });
        };
        const fallback = () => {
            const scratch = document.createElement("textarea");
            scratch.value = link.href;
            scratch.setAttribute("readonly", "");
            scratch.style.cssText = "position:fixed;opacity:0;pointer-events:none";
            document.body.appendChild(scratch);
            scratch.select();
            try {
                document.execCommand("copy");
            }
            catch {
            }
            scratch.remove();
            done();
        };
        try {
            navigator.clipboard.writeText(link.href).then(done, fallback);
        }
        catch {
            fallback();
        }
    },
});

// ---------------------------------------------------------------------------
// Recommendations and rewards
// ---------------------------------------------------------------------------
/** Build a taste profile from the shopper's ratings and pick the coffee that fits it best. */
function tasteProfile() {
    const profile: TasteScores = { fruity: 0, floral: 0, choc: 0, bright: 0 };
    let ratedCount = 0;
    let liked: CoffeeId | null = null;
    let best = 0;
    COFFEE_IDS.forEach((id) => {
        let rating = state.ratings[id] || 0;
        (state.myReviews[id] || []).forEach((review) => {
            rating = rating ? (rating + review.s) / 2 : review.s;
        });
        if (!!rating) {
            ratedCount++;
            const delta = rating - 3;
            (Object.keys(profile) as TasteKey[]).forEach((key) => {
                profile[key] += delta * FLAVOUR_SCORES[id][key];
            });
            if (rating > best) {
                best = rating;
                liked = id;
            }
        }
    });
    if (!ratedCount) {
        return null;
    }
    const seen: Record<CoffeeId, number> = {};
    COFFEE_IDS.forEach((id) => {
        if (state.ratings[id] || state.myReviews[id]) {
            seen[id] = 1;
        }
    });
    let pick: CoffeeId | null = null;
    let bestScore = -1e9;
    COFFEE_IDS.forEach((id) => {
        const rating = state.ratings[id] || 0;
        if (!(id === state.sub.id || rating && rating <= 2)) {
            let score = 0;
            (Object.keys(profile) as TasteKey[]).forEach((key) => {
                score += profile[key] * FLAVOUR_SCORES[id][key];
            });
            if (seen[id]) {
                score -= 4;
            }
            if (score > bestScore) {
                bestScore = score;
                pick = id;
            }
        }
    });
    const maxAbs = Math.max(1, Math.abs(profile.fruity), Math.abs(profile.floral), Math.abs(profile.choc), Math.abs(profile.bright));
    return { prof: profile, max: maxAbs, pick: pick, liked: liked, best: best, n: ratedCount };
}
function pickedForYou() {
    const taste = tasteProfile();
    if (!taste) {
        return '<section class="card" aria-labelledby="pk-title" style="padding:clamp(22px,3vw,32px);display:flex;flex-direction:column;gap:10px"><h2 id="pk-title" class="h3">Picked for you</h2><p class="muted" style="margin:0">Rate a bag below and we will start learning what you like. Every rating changes this suggestion.</p></section>';
    }
    const coffee = COFFEES[taste.pick!];
    const bars = [["Fruity", "fruity"], ["Floral", "floral"], ["Chocolatey", "choc"], ["Bright", "bright"]].map((pair) => {
        const value = taste.prof[pair[1] as TasteKey];
        const percent = Math.round(Math.max(0, value) / taste.max * 100);
        return '<span class="muted">' + pair[0] + '</span><span aria-hidden="true" style="height:8px;border-radius:8px;background:var(--track)"><span style="display:block;height:100%;border-radius:8px;width:' + percent + '%;background:var(--ink);transition:width .5s"></span></span>';
    }).join("");
    const reason = taste.pick === taste.liked ? "You gave it " + taste.best + " stars, so it is first in line again." : taste.best >= 4 ? "Because you gave " + COFFEES[taste.liked].name + " " + taste.best + " stars." : "Steering away from what you rated low.";
    return '<section class="card" aria-labelledby="pk-title" aria-live="polite" style="padding:12px;display:flex;flex-wrap:wrap;gap:20px 28px"><span aria-hidden="true" class="art a' + coffee.art.slice(1) + '" style="flex:1 1 200px;min-height:220px;border-radius:20px"></span><div style="flex:1.4 1 280px;min-width:0;padding:12px;display:flex;flex-direction:column;gap:12px"><span class="mono" style="color:var(--accent-text)">Picked for you \xB7 learns from ' + taste.n + (taste.n === 1 ? " rating" : " ratings") + '</span><h2 id="pk-title" class="h2" style="font-size:clamp(32px,3.4vw,48px)">' + coffee.name + '</h2><p class="serif" style="margin:0;font-size:21px">' + coffee.notes + '</p><p class="muted" style="margin:0">' + reason + '</p><div style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px 14px;font-size:14px;max-width:420px"><span class="mono muted" style="grid-column:1/-1">Your taste so far</span>' + bars + '</div><button type="button" class="btn btn-ink" data-act="subswap" data-val="' + taste.pick + '" style="align-self:flex-start;margin-top:auto">Make it my next bag</button></div></section>';
}
const REWARD_TIERS: { n: string; at: number }[] = [{ n: "Bean", at: 0 }, { n: "Roaster", at: 500 }, { n: "Origin", at: 1200 }];
const REWARDS: { id: string; label: string; cost: number }[] = [{ id: "bag", label: "A free 150 g bag", cost: 400 }, { id: "ship", label: "Free delivery for a year", cost: 900 }, { id: "class", label: "A seat at a cupping class", cost: 1200 }];
function rewardsSection() {
    const points = state.points;
    let tier = REWARD_TIERS[0];
    let nextTier = null as { n: string; at: number } | null;
    REWARD_TIERS.forEach((level, index) => {
        if (points >= level.at) {
            tier = level;
            nextTier = REWARD_TIERS[index + 1] || null;
        }
    });
    const progress = nextTier ? Math.round((points - tier.at) / (nextTier.at - tier.at) * 100) : 100;
    const rewardList = REWARDS.map((reward) => {
        const code = state.redeemed[reward.id];
        return '<li style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-top:1px solid oklch(95.55% 0.0099 87.47 / .2)"><span style="display:flex;flex-direction:column"><strong>' + reward.label + '</strong><span class="mono muted" style="letter-spacing:0;text-transform:none">' + (code ? "Code " + code : reward.cost + " points") + "</span></span>" + (code ? '<span class="mono" style="color:oklch(85.31% 0.0829 159.75)">Redeemed</span>' : '<button type="button" class="btn btn-light" data-act="redeem" data-val="' + reward.id + '" style="min-height:44px;padding:0 18px;font-size:14px" ' + (points < reward.cost ? 'disabled aria-label="' + reward.label + ", needs " + (reward.cost - points) + ' more points"' : "") + ">Redeem</button>") + "</li>";
    }).join("");
    return '<section aria-labelledby="rw-title" class="rw-grid"><div class="card dark" style="padding:clamp(22px,3vw,32px);display:flex;flex-direction:column;gap:14px;border:0"><span class="mono muted">Halden Rewards \xB7 ' + tier.n + ' tier</span><h2 id="rw-title" style="margin:0;display:flex;align-items:baseline;gap:12px"><span style="font-size:clamp(56px,7vw,88px);font-weight:700;letter-spacing:-.05em;line-height:.9;font-variant-numeric:tabular-nums">' + points + '</span><span class="serif" style="font-size:26px;font-weight:400">points</span></h2><div style="display:flex;flex-direction:column;gap:8px"><div aria-hidden="true" style="height:10px;border-radius:10px;background:oklch(95.55% 0.0099 87.47 / .2);overflow:hidden"><div class="bar-fill" style="height:100%;width:' + progress + "%;background:" + ACCENT + ';border-radius:10px;transition:width .6s"></div></div><span style="font-size:15px;color:var(--sand-400)">' + (nextTier ? nextTier.at - points + " points to " + nextTier.n + " tier, with free express delivery" : "Top tier. Thank you.") + '</span></div><p class="mono muted" style="margin:0;letter-spacing:.02em;text-transform:none;font-size:13px">1 point per $1 \xB7 25 for rating a bag \xB7 50 for a review</p><ul style="margin:0;padding:0;list-style:none">' + rewardList + '</ul></div><div class="card" style="padding:clamp(22px,3vw,32px);display:flex;flex-direction:column;gap:14px"><span class="mono" style="color:var(--accent-text)">Give $10, get $10</span><h2 class="h2" style="font-size:clamp(30px,3.2vw,44px)">Share a <span class="serif">first bag.</span></h2><p class="muted" style="margin:0">Friends get $10 off their first order. You get $10 when it ships.</p><div class="field"><label for="ref-link">Your link</label><input id="ref-link" class="ref-link" readonly placeholder="Your personal invite link"></div><div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px"><button type="button" class="btn btn-ink" data-act="refcopy">Copy link</button><span aria-live="polite" style="font-weight:600;color:var(--success)">' + (state.refCopied ? "Copied. Paste it anywhere." : "") + '</span></div><p class="mono muted" style="margin:auto 0 0;letter-spacing:.02em;text-transform:none;font-size:13px">2 friends joined \xB7 $20 earned</p></div></section>';
}

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { account: accountPage };
