/** Find my roast: batch lookup with roast curve and phases. */
import { batchArt } from '../core/batch-art.ts';
import { BATCHES } from '../core/batches.ts';
import { COFFEES } from '../core/catalogue.ts';
import { onFieldInput, onFormSubmit } from '../core/events.ts';
import { addDays, clock, escapeHtml, shortDate } from '../core/format.ts';
import { reducedMotion } from '../core/preferences.ts';
import { onRendered } from '../core/render.ts';
import { ACCENT, setState, state } from '../core/state.ts';
import type { Batch, Route } from '../core/types.ts';
import { COFFEE_COLOURS, coffeeVars } from '../core/ui.ts';
import { roastLabMarkup, syncRoastLab } from '../scene/roast-lab.ts';
import { certificateMarkup } from './certificate.ts';

// ---------------------------------------------------------------------------
// Find my roast page
// ---------------------------------------------------------------------------
function normaliseBatchCode(input: string) {
    const cleaned = String(input || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return /^HB\d{4}$/.test(cleaned) ? "HB-" + cleaned.slice(2) : /^\d{4}$/.test(cleaned) ? "HB-" + cleaned : String(input || "").toUpperCase().trim();
}
function roastTempAt(batch: Batch, seconds: number) {
    const turningPoint = 75;
    if (seconds <= turningPoint) {
        const dryProgress = seconds / turningPoint;
        return batch.charge - (batch.charge - 92) * (1 - Math.pow(1 - dryProgress, 2));
    }
    const riseProgress = Math.min(1, (seconds - turningPoint) / (batch.time - turningPoint));
    return 92 + (batch.drop - 92) * (1 - Math.pow(1 - riseProgress, 1.75));
}
/** SVG chart of bean temperature and rate of rise for one roast batch. */
function roastCurveSvg(batch: Batch) {
    const width = 640;
    const height = 300;
    const padLeft = 48;
    const padRight = 48;
    const padTop = 18;
    const padBottom = 36;
    const xAt = (seconds: number) => padLeft + seconds / batch.time * (width - padLeft - padRight);
    const yTemp = (temp: number) => padTop + (1 - (temp - 80) / 150) * (height - padTop - padBottom);
    const yRor = (ror: number) => padTop + (1 - ror / 30) * (height - padTop - padBottom);
    const tempPoints = [];
    const rorPoints = [];
    for (let second = 0;second <= batch.time;second += 6) {
        tempPoints.push(xAt(second).toFixed(1) + "," + yTemp(roastTempAt(batch, second)).toFixed(1));
        if (second >= 90) {
            const ahead = Math.min(second + 15, batch.time);
            const behind = second - 15;
            const rateOfRise = (roastTempAt(batch, ahead) - roastTempAt(batch, behind)) * 60 / (ahead - behind);
            rorPoints.push(xAt(second).toFixed(1) + "," + yRor(Math.max(0, Math.min(30, rateOfRise))).toFixed(1));
        }
    }
    let grid = "";
    [100, 150, 200].forEach((temp) => {
        grid += '<line x1="' + padLeft + '" x2="' + (width - padRight) + '" y1="' + yTemp(temp) + '" y2="' + yTemp(temp) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (padLeft - 8) + '" y="' + (yTemp(temp) + 4) + '" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">' + temp + "\xB0</text>";
    });
    [0, 10, 20, 30].forEach((ror) => {
        grid += '<text x="' + (width - padRight + 8) + '" y="' + (yRor(ror) + 4) + '" font-size="11" fill="' + ACCENT + '" fill-opacity=".85">' + ror + "</text>";
    });
    for (let minute = 0;minute * 60 <= batch.time;minute += 2) {
        grid += '<text x="' + xAt(minute * 60) + '" y="' + (height - 12) + '" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity=".6">' + minute + ":00</text>";
    }
    const crackX = xAt(batch.fc);
    return '<svg class="curve" data-curve="' + batch.time + ',' + padLeft + ',' + (width - padRight) + '" viewBox="0 0 ' + width + " " + height + `" role="img" tabindex="0" aria-labelledby="curve-t" aria-describedby="curve-read" style="width:100%;height:auto;display:block;font-family:var(--font-mono);touch-action:pan-y"><title id="curve-t">Roast curve. Bean temperature falls to 92 \xB0C, then rises to ` + batch.drop + " \xB0C at drop, " + clock(batch.time) + ". First crack at " + clock(batch.fc) + '.</title><rect class="curve-late" x="' + crackX + '" y="' + padTop + '" width="' + (xAt(batch.time) - crackX) + '" height="' + (height - padTop - padBottom) + '" fill="' + ACCENT + '" fill-opacity=".1"/>' + grid + '<g class="curve-late"><line x1="' + crackX + '" x2="' + crackX + '" y1="' + padTop + '" y2="' + (height - padBottom) + '" stroke="' + ACCENT + '" stroke-dasharray="4 4"/><text x="' + (crackX + 6) + '" y="' + (padTop + 14) + '" font-size="11" fill="' + ACCENT + '">First crack</text></g><polyline class="curve-line" pathLength="1" points="' + rorPoints.join(" ") + '" fill="none" stroke="' + ACCENT + '" stroke-width="2" stroke-opacity=".85"/><polyline class="curve-line" pathLength="1" points="' + tempPoints.join(" ") + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><g class="curve-guide" aria-hidden="true"><line y1="' + padTop + '" y2="' + (height - padBottom) + '" stroke="currentColor" stroke-opacity=".35"/><circle r="6" fill="var(--bone)" stroke="currentColor" stroke-width="3"/></g></svg>';
}
/** The batch's own artwork, with a short explanation and a link to save it. */
function batchArtFigure(code: string, batch: Batch): string {
    const coffee = COFFEES[batch.id];
    const art = batchArt({ code, name: coffee.name, notes: coffee.n, agtron: batch.agtron, time: batch.time, fc: batch.fc, colour: COFFEE_COLOURS[batch.id].c }, "art-" + code);
    const file = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(art);
    return '<figure class="batch-figure">' + art + '<figcaption><h3 class="h3" style="font-size:22px">This batch, drawn</h3><p class="muted" style="margin:0">Every batch gets its own artwork, generated from its code, its tasting notes and its roast. One ring for each minute in the drum, the dotted one at first crack, and a motif for each note: ' + coffee.n.join(", ").toLowerCase() + '. No two batches look alike.</p><a class="linkbtn" href="' + file + '" download="halden-' + code + '.svg">Save the artwork</a></figcaption></figure>';
}
export function roastPage() {
    const hit = state.batchHit;
    const batch = hit ? BATCHES[hit] : null;
    const sampleChips = Object.keys(BATCHES).map((code) => '<button type="button" class="chip" data-act="batchtry" data-val="' + code + '" style="min-height:44px;font-size:14px">' + code + " \xB7 " + COFFEES[BATCHES[code].id].name + "</button>").join("");
    let detail = "";
    if (batch) {
        const coffee = COFFEES[batch.id];
        const roastedOn = addDays(/* @__PURE__ */ new Date(), -batch.ago);
        const dryPercent = Math.round(150 / batch.time * 100);
        const devPercent = Math.round((batch.time - batch.fc) / batch.time * 100);
        const maillardPercent = 100 - dryPercent - devPercent;
        const stat = (label: string, value: string | number, note: string) => '<div style="display:flex;flex-direction:column;gap:4px;padding:16px 18px;border-radius:18px;background:var(--surface-raised)"><span class="mono muted">' + label + '</span><span style="font-weight:700;font-size:30px;letter-spacing:-.03em;line-height:1">' + value + "</span>" + (note ? '<span class="muted" style="font-size:13px">' + note + "</span>" : "") + "</div>";
        detail = '<section data-key="batch-' + hit + '" aria-live="polite" aria-labelledby="batch-title" class="card" style="' + coffeeVars(batch.id) + 'box-shadow:inset 0 8px 0 var(--c);padding:clamp(18px,3vw,32px);display:flex;flex-direction:column;gap:24px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:18px"><span aria-hidden="true" class="art a' + coffee.art.slice(1) + '" style="width:84px;height:84px;border-radius:20px;flex:none"></span><div style="flex:1;min-width:200px;display:flex;flex-direction:column;gap:4px"><span class="mono" style="align-self:flex-start;padding:4px 10px;border-radius:999px;background:var(--c);color:var(--white)">Batch ' + hit + '</span><h2 id="batch-title" class="h2" style="font-size:clamp(32px,4vw,52px)">' + coffee.name + '</h2><span class="serif" style="font-size:22px">' + coffee.notes + '</span></div><button type="button" class="btn btn-ink" data-act="open" data-id="' + batch.id + '">Shop this coffee</button></div><div class="g4" style="gap:12px">' + stat("Roasted", shortDate(roastedOn), "by " + batch.roaster + ", " + batch.ago + " days ago") + stat("Roast time", clock(batch.time), "charge " + batch.charge + " \xB0C, drop " + batch.drop + " \xB0C") + stat("Cup score", batch.score, "cupped the next morning") + stat("Agtron", batch.agtron, "colour reading, higher is lighter") + '</div>' + batchArtFigure(hit!, batch) + '<div style="display:flex;flex-direction:column;gap:10px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px"><h3 class="h3" style="font-size:22px">Roast curve</h3><span class="mono" style="display:flex;gap:16px;letter-spacing:0;text-transform:none;font-size:13px"><span><i aria-hidden="true" style="display:inline-block;width:18px;height:3px;background:currentColor;vertical-align:middle;margin-right:6px"></i>Bean temp, \xB0C</span><span style="color:var(--accent-text)"><i aria-hidden="true" style="display:inline-block;width:18px;height:2px;background:' + ACCENT + ';vertical-align:middle;margin-right:6px"></i>Rate of rise, \xB0C/min</span></span></div><div style="background:var(--surface-raised);border-radius:20px;padding:14px 10px 6px">' + roastCurveSvg(batch) + '<output id="curve-read" class="mono curve-read">Point at the curve, or focus it and use the arrow keys, to read any moment.</output></div></div><div style="display:flex;flex-direction:column;gap:10px"><h3 class="h3" style="font-size:22px">Roast phases</h3><div class="phase-bar" role="img" aria-label="Drying ' + dryPercent + " percent, Maillard " + maillardPercent + " percent, development " + devPercent + ' percent" style="display:flex;height:44px;border-radius:14px;overflow:hidden;font-weight:600;font-size:14px"><span style="flex:' + dryPercent + ';background:var(--roast-dry);color:var(--espresso);display:flex;align-items:center;padding:0 12px">Drying ' + dryPercent + '%</span><span style="flex:' + maillardPercent + ';background:var(--roast-medium);color:var(--espresso);display:flex;align-items:center;padding:0 12px">Maillard ' + maillardPercent + '%</span><span style="flex:' + devPercent + ';background:var(--roast-dark);color:var(--white);display:flex;align-items:center;padding:0 12px;white-space:nowrap">Dev. ' + devPercent + '%</span></div><p class="muted" style="margin:0;font-size:15px">Short development keeps the fruit and the acidity. That is what makes this a light roast. Batch size ' + batch.size + ".</p></div></section>" + certificateMarkup(hit!);
    }
    return '<main class="wrap" style="padding-top:clamp(40px,5vw,72px);padding-bottom:clamp(56px,7vw,104px);display:flex;flex-direction:column;gap:28px"><div style="display:flex;flex-direction:column;gap:12px"><p class="mono muted" style="margin:0">Transparency</p><h1 class="h1" style="font-size:clamp(48px,7vw,104px)">Find my <span class="serif">roast.</span></h1><p style="margin:0;max-width:36em;font-size:18px">Every bag has a batch code printed on the back. Type it in to see the day it was roasted, who roasted it, the cup score and the full roast curve.</p></div><form data-form="batch" novalidate toolname="look_up_roast_batch" tooldescription="Looks up a Halden roast batch by the code printed on the bag, such as HB-0114, and shows its roast curve, roaster, colour reading, cup score and roast certificate." class="card" style="padding:clamp(18px,3vw,28px);display:flex;flex-direction:column;gap:14px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px"><div class="field" style="flex:1 1 260px"><label for="batch-in">Batch code</label><input id="batch-in" name="code" data-bfield="1" toolparamdescription="The batch code from the bag: two letters, a dash and four digits, for example HB-0114." value="' + escapeHtml(state.batch) + '" placeholder="For example HB-0114" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="batch-err"></div><button type="submit" class="btn btn-acc" style="background:' + ACCENT + '">Look it up</button></div><p id="batch-err" aria-live="polite" style="margin:0;min-height:22px;font-size:14px;font-weight:600;color:var(--danger)">' + escapeHtml(state.batchErr) + '</p><div style="display:flex;flex-direction:column;gap:8px"><span class="mono muted">No bag to hand? Try one</span><div style="display:flex;flex-wrap:wrap;gap:8px">' + sampleChips + "</div></div></form>" + detail + roastLabMarkup() + "</main>";
}
function lookupBatch(input: string) {
    const code = normaliseBatchCode(input);
    if (!code) {
        setState({ batchErr: "Type the code from the back of your bag.", batchHit: null });
        return;
    }
    if (!BATCHES[code]) {
        setState({ batch: input, batchErr: "We could not find " + code + ". Codes look like HB-0114.", batchHit: null });
        return;
    }
    setState({ batch: code, batchErr: "", batchHit: code });
    const title = document.getElementById("batch-title");
    if (title) {
        title.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
    }
}

onFormSubmit("batch", () => {
    const input = document.getElementById("batch-in") as HTMLInputElement | null;
    lookupBatch(input ? input.value : state.batch);
    const hit = state.batchHit && BATCHES[state.batchHit];
    return hit ? { batch: state.batchHit, coffee: COFFEES[hit.id].name, roaster: hit.roaster, roastTime: hit.time, agtron: hit.agtron, cupScore: hit.score } : { error: state.batchErr || "No batch found." };
});
onFieldInput("data-bfield", (input) => {
    state.batch = input.value;
});

// ---------------------------------------------------------------------------
// Reading the curve: pointer or arrow keys move a guide along it and read out the moment.
// ---------------------------------------------------------------------------
let curveSecond = 0;
function readCurve(svg: SVGSVGElement, second: number): void {
    const batch = state.batchHit ? BATCHES[state.batchHit] : null;
    const [total, left, right] = (svg.getAttribute("data-curve") || "").split(",").map(Number) as [number, number, number];
    if (!batch || !total) return;
    curveSecond = Math.round(Math.max(0, Math.min(total, second)));
    const x = left + curveSecond / total * (right - left);
    const temp = roastTempAt(batch, curveSecond);
    const y = 18 + (1 - (temp - 80) / 150) * (300 - 18 - 36);
    const guide = svg.querySelector<SVGGElement>(".curve-guide");
    guide?.setAttribute("transform", "translate(" + x.toFixed(1) + ",0)");
    guide?.querySelector("circle")?.setAttribute("cy", y.toFixed(1));
    guide?.classList.add("on");
    const phase = curveSecond < 150 ? "drying" : curveSecond < batch.fc ? "Maillard" : "development, after first crack";
    const read = document.getElementById("curve-read");
    if (read) read.textContent = clock(curveSecond) + " · " + Math.round(temp) + " °C · " + phase;
}
document.addEventListener("pointermove", (event) => {
    const svg = event.target instanceof Element ? event.target.closest<SVGSVGElement>("svg.curve") : null;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const [total, left, right] = (svg.getAttribute("data-curve") || "").split(",").map(Number) as [number, number, number];
    const x = (event.clientX - box.left) / box.width * 640;
    readCurve(svg, (x - left) / (right - left) * total);
});
document.addEventListener("keydown", (event) => {
    const svg = event.target instanceof Element ? event.target.closest<SVGSVGElement>("svg.curve") : null;
    if (!svg || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    readCurve(svg, curveSecond + (event.key === "ArrowRight" ? 15 : -15));
});

// The roast scene follows every render (it attaches when its section is near the screen).
onRendered(syncRoastLab);

/** The routes this module draws, picked up by render(). */
export const pages: Partial<Record<Route, () => string>> = { roast: roastPage };
