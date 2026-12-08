/**
 * The roast certificate: one printable page per batch, with everything known about it,
 * plus a share image drawn in the browser (SVG to canvas to PNG) and a link that opens it.
 */
import { batchArt } from '../core/batch-art.ts';
import { BATCHES } from '../core/batches.ts';
import { COFFEES } from '../core/catalogue.ts';
import { registerActions } from '../core/events.ts';
import { addDays, clock, escapeHtml, shortDate } from '../core/format.ts';
import { ORIGINS } from '../core/origins.ts';
import { href } from '../core/routing.ts';
import { setState, state } from '../core/state.ts';
import type { Batch } from '../core/types.ts';
import { COFFEE_COLOURS, coffeeVars } from '../core/ui.ts';

let shareNote = '';

// A certificate link (find-my-roast/?batch=HB-0114) opens straight on that batch.
const linked = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('batch') || '').toUpperCase() : '';
if (BATCHES[linked]) Object.assign(state, { batch: linked, batchHit: linked });

export function certificateUrl(code: string): string {
    const url = new URL(href('roast'), location.href);
    url.search = '?batch=' + code;
    url.hash = 'cert';
    return url.href;
}

interface Facts { code: string; batch: Batch; roasted: Date; dev: number; rows: [string, string][] }

function facts(code: string): Facts {
    const batch = BATCHES[code];
    const coffee = COFFEES[batch.id];
    const origin = ORIGINS[batch.id];
    const roasted = addDays(new Date(), -batch.ago);
    const dev = Math.round((batch.time - batch.fc) / batch.time * 100);
    return {
        code, batch, roasted, dev,
        rows: [
            ['Grown by', origin.farm],
            ['Region', origin.region + ', ' + origin.country],
            ['Altitude', coffee.alt],
            ['Variety', coffee.variety],
            ['Process', coffee.process],
            ['Roasted', shortDate(roasted) + ' by ' + batch.roaster + ', ' + batch.size + ' batch'],
            ['Roast', clock(batch.time) + ' in the drum, first crack at ' + clock(batch.fc) + ', ' + dev + '% development'],
            ['Temperature', 'Charge ' + batch.charge + ' °C, drop ' + batch.drop + ' °C'],
            ['Colour', 'Agtron ' + batch.agtron],
            ['Cup score', batch.score + ' out of 100'],
        ],
    };
}

export function certificateMarkup(code: string): string {
    const f = facts(code);
    const coffee = COFFEES[f.batch.id];
    const art = batchArt({ code, name: coffee.name, notes: coffee.n, agtron: f.batch.agtron, time: f.batch.time, fc: f.batch.fc, colour: COFFEE_COLOURS[f.batch.id].c }, 'cert-art-' + code);
    return '<section id="cert" class="cert-wrap" aria-labelledby="cert-title"><article class="cert" style="' + coffeeVars(f.batch.id) + '"><header class="cert-head"><span class="cert-brand">Halden</span><span class="mono">Certificate No. ' + code + '</span></header>'
        + '<div class="cert-body"><div class="cert-text"><p class="mono cert-kicker">Roast certificate</p><h3 id="cert-title" class="cert-name">' + coffee.name + '</h3><p class="serif cert-notes">' + coffee.notes + '</p>'
        + '<dl class="cert-rows">' + f.rows.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + escapeHtml(v) + '</dd></div>').join('') + '</dl></div>'
        + '<figure class="cert-art">' + art + '<figcaption class="mono">Drawn from this batch</figcaption></figure></div>'
        + '<footer class="cert-foot"><span class="serif cert-sign">' + f.batch.roaster + '</span><span class="cert-sign-label mono">Roaster, Halden Coffee Roasters</span><span class="cert-link mono">Look it up any time: find-my-roast · ' + code + '</span></footer></article>'
        + '<div class="cert-actions"><button type="button" class="btn btn-ink" data-act="certprint">Print or save as PDF</button><button type="button" class="btn btn-ghost" data-act="certshare" data-val="' + code + '">Share the image</button><button type="button" class="linkbtn" data-act="certlink" data-val="' + code + '">Copy link</button><p class="cert-note" role="status">' + escapeHtml(shareNote) + '</p></div></section>';
}

// ---------------------------------------------------------------------------
// Share image: 1200 × 630, drawn as SVG and turned into a PNG in the browser.
// ---------------------------------------------------------------------------
function esc(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function shareSvg(code: string): string {
    const f = facts(code);
    const coffee = COFFEES[f.batch.id];
    const colour = COFFEE_COLOURS[f.batch.id].c;
    const art = batchArt({ code, name: coffee.name, notes: coffee.n, agtron: f.batch.agtron, time: f.batch.time, fc: f.batch.fc, colour }, 'share-art')
        .replace('<svg ', '<svg x="690" y="75" width="440" height="440" ');
    const sans = 'Helvetica Neue, Arial, sans-serif';
    const lines = [
        ['ROASTED', shortDate(f.roasted) + ' by ' + f.batch.roaster],
        ['ROAST', clock(f.batch.time) + ', ' + f.dev + '% development'],
        ['ORIGIN', ORIGINS[f.batch.id].region + ', ' + ORIGINS[f.batch.id].country],
        ['CUP SCORE', String(f.batch.score)],
    ];
    return '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">'
        + '<rect width="1200" height="630" fill="#F3F0E9"/><rect x="24" y="24" width="1152" height="582" rx="28" fill="none" stroke="#15110E" stroke-opacity=".2" stroke-width="2"/><rect x="24" y="24" width="12" height="582" fill="' + colour + '"/>'
        + '<text x="80" y="104" font-family="' + sans + '" font-size="30" font-weight="800" fill="#15110E" letter-spacing="-1">Halden</text>'
        + '<text x="80" y="160" font-family="' + sans + '" font-size="18" fill="#6B625A" letter-spacing="3">ROAST CERTIFICATE · ' + code + '</text>'
        + '<text x="80" y="250" font-family="' + sans + '" font-size="76" font-weight="700" fill="#15110E" letter-spacing="-3">' + esc(coffee.name) + '</text>'
        + '<text x="80" y="300" font-family="Georgia, serif" font-style="italic" font-size="32" fill="#15110E">' + esc(coffee.notes) + '</text>'
        + lines.map(([k, v], i) => '<text x="80" y="' + (380 + i * 52) + '" font-family="' + sans + '" font-size="15" fill="#6B625A" letter-spacing="2">' + k + '</text><text x="250" y="' + (380 + i * 52) + '" font-family="' + sans + '" font-size="24" font-weight="600" fill="#15110E">' + esc(v) + '</text>').join('')
        + art + '<text x="910" y="560" text-anchor="middle" font-family="' + sans + '" font-size="15" fill="#6B625A" letter-spacing="2">DRAWN FROM THIS BATCH</text></svg>';
}

async function sharePng(code: string): Promise<Blob> {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(shareSvg(code));
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    canvas.getContext('2d')!.drawImage(img, 0, 0);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'));
}

function download(blob: Blob, name: string): void {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function share(code: string): Promise<void> {
    const name = 'halden-roast-' + code + '.png';
    try {
        const blob = await sharePng(code);
        const file = new File([blob], name, { type: 'image/png' });
        const data = { files: [file], title: 'Roast certificate ' + code, text: COFFEES[BATCHES[code].id].name + ', batch ' + code + ': ' + certificateUrl(code) };
        if (typeof navigator.canShare === 'function' && navigator.canShare(data)) {
            await navigator.share(data);
            shareNote = '';
        }
        else {
            // No file sharing here (most desktops): save the picture instead.
            download(blob, name);
            shareNote = 'Saved as ' + name + '.';
        }
    }
    catch (error) {
        shareNote = error instanceof DOMException && error.name === 'AbortError' ? '' : 'The image could not be made here. Try Print or save as PDF.';
    }
    setState({});
}

registerActions({
    certprint: () => {
        window.print();
    },
    certshare: ({ val }) => {
        void share(val);
    },
    certlink: async ({ val }) => {
        try {
            await navigator.clipboard.writeText(certificateUrl(val));
            shareNote = 'Link copied.';
        }
        catch {
            shareNote = 'Copy this link: ' + certificateUrl(val);
        }
        setState({});
    },
});
