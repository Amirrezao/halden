/**
 * "Watch it roast": the roast page's signature section. A slider (or the play button)
 * moves through a light roast; the beans change colour on screen and the readout names
 * the phase, the time and the bean temperature.
 *
 * The section is plain HTML first: the slider and readout work without the 3D scene, and
 * a CSS gradient bar shows the colour. The WebGPU scene (roast-scene.ts) loads only when
 * the section comes within 300 px of the screen, on devices with WebGPU or WebGL 2.
 */
import { frugal } from '../core/prefetch.ts';
import { reducedMotion } from '../core/preferences.ts';
import { isPrerender } from '../core/routing.ts';
import type { RoastScene } from './roast-scene.ts';

/** Time (minutes), bean temperature (°C) and name of each phase, along the roast. */
const PHASES: { until: number; name: string; text: string }[] = [
    { until: 0.36, name: 'Drying', text: 'Water leaves the bean. Green turns pale, then yellow, and the smell is of grass and hay.' },
    { until: 0.72, name: 'Maillard', text: 'Sugars and amino acids brown together. Bread, caramel and nuts start to appear.' },
    { until: 0.78, name: 'First crack', text: 'Steam cracks the beans open with a pop, and they swell. A light roast is ready soon after.' },
    { until: 1.01, name: 'Development', text: 'The minutes after first crack. We stop early, while fruit and acidity are still bright.' },
];
const minutes = (p: number) => p * 10.5;
/** A typical bean-temperature curve: fast at first, slowing towards first crack at 196 °C. */
const celsius = (p: number) => Math.round(20 + 188 * (1 - Math.pow(1 - p, 1.7)));
const clock = (p: number) => {
    const total = Math.round(minutes(p) * 60);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
};

export function roastLabMarkup(): string {
    return '<section class="roast-lab card" data-key="roast-lab" aria-labelledby="roast-lab-title"><div class="roast-lab-text"><p class="mono muted" style="margin:0">Signature roast</p><h2 id="roast-lab-title" class="h2" style="font-size:clamp(32px,4vw,56px)">Watch it <span class="serif">roast.</span></h2><p class="muted" style="margin:0">Ten and a half minutes in our drum, from green to the light roast we ship. Drag the slider, or press play.</p>'
        + '<div class="roast-lab-live" data-own="1"><output class="roast-readout" for="roast-t" aria-live="polite"><strong class="roast-phase">Drying</strong> <span class="mono roast-numbers">0:00 · 20 °C</span><span class="roast-note">' + PHASES[0]!.text + '</span></output>'
        + '<div class="roast-controls"><button type="button" class="btn btn-ink roast-play" aria-pressed="false">Play the roast</button><label class="sr" for="roast-t">Roast progress</label><input id="roast-t" class="roast-range" type="range" min="0" max="1000" value="0" step="1"></div></div></div>'
        + '<div class="roast-stage" data-own="1" aria-hidden="true"></div></section>';
}

let scene: RoastScene | null = null;
let loading: Promise<RoastScene | null> | null = null;
let watcher: IntersectionObserver | null = null;
let wired: HTMLElement | null = null;
let playing = 0;

function canDraw3D(): boolean {
    if (isPrerender || frugal()) return false;
    if ('gpu' in navigator) return true;
    try {
        return !!document.createElement('canvas').getContext('webgl2');
    }
    catch {
        return false;
    }
}

function show(section: HTMLElement, progress: number): void {
    const phase = PHASES.find((item) => progress < item.until) ?? PHASES[PHASES.length - 1]!;
    section.style.setProperty('--roast', String(progress));
    section.querySelector('.roast-phase')!.textContent = phase.name;
    section.querySelector('.roast-numbers')!.textContent = clock(progress) + ' · ' + celsius(progress) + ' °C';
    section.querySelector('.roast-note')!.textContent = phase.text;
    section.querySelector<HTMLInputElement>('#roast-t')!.setAttribute('aria-valuetext', phase.name + ', ' + clock(progress) + ' minutes, ' + celsius(progress) + ' degrees');
    scene?.setProgress(progress);
}

function wire(section: HTMLElement): void {
    const range = section.querySelector<HTMLInputElement>('#roast-t')!;
    const play = section.querySelector<HTMLButtonElement>('.roast-play')!;
    const stop = () => {
        cancelAnimationFrame(playing);
        playing = 0;
        play.setAttribute('aria-pressed', 'false');
        play.textContent = 'Play the roast';
    };
    range.addEventListener('input', () => {
        stop();
        show(section, Number(range.value) / 1000);
    });
    play.addEventListener('click', () => {
        if (playing) return stop();
        if (Number(range.value) >= 1000) range.value = '0';
        play.setAttribute('aria-pressed', 'true');
        play.textContent = 'Pause';
        // Ten and a half minutes in eight seconds; with reduced motion, jump straight to the end.
        let last = 0;
        const step = (time: number) => {
            const dt = last ? (time - last) / 1000 : 0;
            last = time;
            const next = reducedMotion() ? 1000 : Math.min(1000, Number(range.value) + dt * 125);
            range.value = String(next);
            show(section, next / 1000);
            playing = next < 1000 ? requestAnimationFrame(step) : (stop(), 0);
        };
        playing = requestAnimationFrame(step);
    });
}

/** Called after every render: wires the controls once, and attaches the scene when near. */
export function syncRoastLab(): void {
    const section = document.querySelector<HTMLElement>('.roast-lab');
    if (!section) {
        watcher?.disconnect();
        watcher = null;
        scene?.detach();
        wired = null;
        return;
    }
    if (wired !== section) {
        wired = section;
        wire(section);
        show(section, 0);
    }
    const stage = section.querySelector<HTMLElement>('.roast-stage')!;
    if (!canDraw3D() || stage.querySelector('canvas') || watcher) return;
    watcher = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher?.disconnect();
        watcher = null;
        loading ??= import('./roast-scene.ts').then(({ createRoastScene }) => (scene = createRoastScene())).catch(() => null);
        void loading.then(async (ready) => {
            if (ready && stage.isConnected && (await ready.attach(stage))) {
                ready.setProgress(Number(section.querySelector<HTMLInputElement>('#roast-t')!.value) / 1000);
            }
        });
    }, { rootMargin: '300px' });
    watcher.observe(stage);
}
