/**
 * Optional brew sounds, made in the browser with the Web Audio API.
 * Nothing is downloaded and nothing plays until the visitor turns sound on:
 * the audio context is only created after a click, as browsers require.
 */
import { SOUND_KEY } from './storage-keys.ts';

type Voice = 'grind' | 'pour' | 'chime';

/** Quiet by default: UI sounds should sit well under the visitor's own volume. */
const MASTER_LEVEL = 0.28;

let enabled = readEnabled();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const voices = new Map<Voice, { stop: (at: number) => void }>();

function readEnabled(): boolean {
    try {
        return localStorage.getItem(SOUND_KEY) === 'on';
    }
    catch {
        return false;
    }
}

export function soundSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.AudioContext === 'function';
}

export function soundOn(): boolean {
    return enabled && soundSupported();
}

/** Two seconds of white noise, long enough that the loop is not heard. */
function makeNoise(audio: AudioContext): AudioBuffer {
    const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
}

function audio(): AudioContext | null {
    if (!soundSupported()) return null;
    if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = MASTER_LEVEL;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.ratio.value = 8;
        master.connect(limiter).connect(ctx.destination);
        noise = makeNoise(ctx);
        document.addEventListener('visibilitychange', () => {
            if (!ctx) return;
            if (document.hidden) void ctx.suspend();
            else if (enabled) void ctx.resume();
        });
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

function noiseSource(a: AudioContext): AudioBufferSourceNode {
    const src = a.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.loopStart = Math.random();
    return src;
}

/** A gain node shaped as a soft attack, a hold and a fade. */
function envelope(a: AudioContext, start: number, attack: number, hold: number, release: number, peak: number): GainNode {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + attack);
    g.gain.setValueAtTime(peak, start + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + release);
    return g;
}

/** Start a voice, cutting off the previous sound of the same kind. */
function claim(voice: Voice, a: AudioContext, sources: AudioScheduledSourceNode[], out: GainNode, end: number): void {
    voices.get(voice)?.stop(a.currentTime);
    const handle = {
        stop: (at: number) => {
            out.gain.cancelScheduledValues(at);
            out.gain.setTargetAtTime(0.0001, at, 0.03);
            for (const s of sources) {
                try {
                    s.stop(at + 0.15);
                }
                catch {
                }
            }
        },
    };
    voices.set(voice, handle);
    for (const s of sources) s.stop(end);
    sources[0].addEventListener('ended', () => {
        if (voices.get(voice) === handle) voices.delete(voice);
    });
}

/**
 * Burr grinder. Finer settings sound higher and grittier, coarser ones lower,
 * so the sound follows the grind slider.
 */
function grindVoice(a: AudioContext, um: number): void {
    const t = a.currentTime + 0.02;
    const fine = 1 - Math.min(1, Math.max(0, (um - 150) / 1250));
    const out = envelope(a, t, 0.09, 0.95, 0.3, 0.9);
    out.connect(master!);
    // The crunch: noise through a resonant band that sits higher for finer grinds.
    const crunch = noiseSource(a);
    const band = a.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100 + fine * 2700;
    band.Q.value = 1.1;
    // The burrs turning: a fast wobble on the crunch level.
    const wobble = a.createGain();
    wobble.gain.value = 0.55;
    const lfo = a.createOscillator();
    lfo.frequency.value = 22 + fine * 14;
    const depth = a.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(wobble.gain);
    crunch.connect(band).connect(wobble).connect(out);
    // The motor: a low hum under it all.
    const motor = a.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.value = 96;
    const hum = a.createBiquadFilter();
    hum.type = 'lowpass';
    hum.frequency.value = 320;
    const humLevel = a.createGain();
    humLevel.gain.value = 0.18;
    motor.connect(hum).connect(humLevel).connect(out);
    const sources = [crunch, lfo, motor];
    for (const s of sources) s.start(t);
    claim('grind', a, sources, out, t + 1.4);
}

/** Water from a kettle: soft filtered noise with small bubbles rising through it. */
function pourVoice(a: AudioContext, seconds: number): void {
    const t = a.currentTime + 0.02;
    const out = envelope(a, t, 0.25, seconds - 0.65, 0.4, 0.8);
    out.connect(master!);
    const stream = noiseSource(a);
    const low = a.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1500;
    const high = a.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 260;
    // The stream wanders a little, as a hand-held kettle does.
    const drift = a.createOscillator();
    drift.frequency.value = 0.7;
    const driftDepth = a.createGain();
    driftDepth.gain.value = 380;
    drift.connect(driftDepth).connect(low.frequency);
    const level = a.createGain();
    level.gain.value = 0.7;
    stream.connect(high).connect(low).connect(level).connect(out);
    const sources: AudioScheduledSourceNode[] = [stream, drift];
    // Bubbles: very short sine chirps that rise in pitch.
    const count = Math.round(seconds * 11);
    for (let i = 0; i < count; i++) {
        const at = t + 0.2 + Math.random() * (seconds - 0.6);
        const bubble = a.createOscillator();
        const f = 520 + Math.random() * 780;
        bubble.frequency.setValueAtTime(f, at);
        bubble.frequency.exponentialRampToValueAtTime(f * 1.6, at + 0.04);
        const g = envelope(a, at, 0.004, 0.012, 0.04, 0.06 + Math.random() * 0.06);
        bubble.connect(g).connect(out);
        bubble.start(at);
        sources.push(bubble);
    }
    stream.start(t);
    drift.start(t);
    claim('pour', a, sources, out, t + seconds);
}

/** A soft bell: one note for a new step, a rising three for the finish. */
function chimeVoice(a: AudioContext, notes: number[]): void {
    const t = a.currentTime + 0.02;
    const out = a.createGain();
    out.gain.value = 1;
    out.connect(master!);
    const sources: AudioScheduledSourceNode[] = [];
    notes.forEach((f, i) => {
        const at = t + i * 0.16;
        for (const [ratio, level] of [[1, 0.32], [2.76, 0.07]] as const) {
            const o = a.createOscillator();
            o.frequency.value = f * ratio;
            const g = envelope(a, at, 0.006, 0, 1.3 - ratio * 0.25, level);
            o.connect(g).connect(out);
            o.start(at);
            sources.push(o);
        }
    });
    claim('chime', a, sources, out, t + notes.length * 0.16 + 1.4);
}

function play(fn: (a: AudioContext) => void, force = false): void {
    if (!force && !soundOn()) return;
    const a = audio();
    if (a) fn(a);
}

export const sound = {
    grind: (um: number, force = false) => play((a) => grindVoice(a, um), force),
    /** Kept under three seconds, so no pour ever needs its own stop button. */
    pour: (seconds = 2.4) => play((a) => pourVoice(a, Math.min(2.8, Math.max(1.2, seconds)))),
    step: () => play((a) => chimeVoice(a, [784])),
    done: () => play((a) => chimeVoice(a, [659, 784, 1047])),
};

/** Turn sound on or off and remember the choice. Must run inside a click. */
export function toggleSound(): boolean {
    enabled = !enabled;
    try {
        if (enabled) localStorage.setItem(SOUND_KEY, 'on');
        else localStorage.removeItem(SOUND_KEY);
    }
    catch {
    }
    if (enabled) {
        // Creating the context here, inside the click, lets it start running.
        sound.step();
    }
    else if (ctx) {
        for (const v of voices.values()) v.stop(ctx.currentTime);
        voices.clear();
    }
    return enabled;
}
