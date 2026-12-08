/**
 * Optional vibration for the brew timer. Only offered where it can work:
 * a touch device whose browser has the Vibration API (Chrome and Samsung
 * Internet on Android). Safari on iPhone has no web vibration at all.
 */
import { VIBRATE_KEY } from './storage-keys.ts';

/** Short and distinct: one tap for a new step, a longer rhythm for the finish. */
export const BUZZ = {
    step: [45] as number[],
    done: [90, 70, 90, 70, 220] as number[],
    confirm: [30] as number[],
};

let enabled = readEnabled();

function readEnabled(): boolean {
    try {
        return localStorage.getItem(VIBRATE_KEY) === 'on';
    }
    catch {
        return false;
    }
}

export function canVibrate(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

export function vibrateOn(): boolean {
    return enabled && canVibrate();
}

export function buzz(pattern: number[]): void {
    if (!vibrateOn() || document.hidden) return;
    try {
        navigator.vibrate(pattern);
    }
    catch {
    }
}

export function stopBuzz(): void {
    if (canVibrate()) {
        try {
            navigator.vibrate(0);
        }
        catch {
        }
    }
}

/** Turn vibration on or off and remember it. Runs inside a tap, so the confirming buzz is allowed. */
export function toggleVibrate(): boolean {
    enabled = !enabled;
    try {
        if (enabled) localStorage.setItem(VIBRATE_KEY, 'on');
        else localStorage.removeItem(VIBRATE_KEY);
    }
    catch {
    }
    if (enabled) buzz(BUZZ.confirm);
    else stopBuzz();
    return enabled;
}
