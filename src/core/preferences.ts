/**
 * The visitor's display preferences: reduced motion, more contrast and data saver.
 * Each one is either the visitor's own choice or, until they make one, the device setting.
 * The same classes are put on <html> by the head script (src/boot.ts) before first paint.
 */
import { CONTRAST_KEY, DATA_KEY, MOTION_KEY } from './storage-keys.ts';

/** "on" and "off" are explicit choices; "system" follows the device setting. */
type Choice = 'on' | 'off' | 'system';

export type PreferenceName = 'motion' | 'contrast' | 'data';

interface Preference {
    key: string;
    className: string;
    /** The saved words for "on" and "off" (motion keeps its older "reduce"/"full"). */
    on: string;
    off: string;
    /** What the device asks for right now. */
    system: () => boolean;
    /** Media query to watch for live changes, where there is one. */
    query: MediaQueryList | null;
    choice: Choice;
}

const media = (q: string): MediaQueryList | null => typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q) : null;

interface SaveDataConnection { saveData?: boolean }

const motionQuery = media('(prefers-reduced-motion: reduce)');
const contrastQuery = media('(prefers-contrast: more)');
// Not Baseline yet; where it is unknown, matchMedia simply never matches.
const dataQuery = media('(prefers-reduced-data: reduce)');

const PREFS: Record<PreferenceName, Preference> = {
    motion: { key: MOTION_KEY, className: 'motion-reduce', on: 'reduce', off: 'full', system: () => !!motionQuery?.matches, query: motionQuery, choice: 'system' },
    contrast: { key: CONTRAST_KEY, className: 'contrast-more', on: 'more', off: 'normal', system: () => !!contrastQuery?.matches, query: contrastQuery, choice: 'system' },
    data: {
        key: DATA_KEY, className: 'data-saver', on: 'save', off: 'full', query: dataQuery, choice: 'system',
        system: () => !!dataQuery?.matches || !!(typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: SaveDataConnection }).connection?.saveData),
    },
};

function readChoice(p: Preference): Choice {
    try {
        const saved = localStorage.getItem(p.key);
        if (saved === p.on) return 'on';
        if (saved === p.off) return 'off';
    }
    catch {
        // Storage blocked: follow the device.
    }
    return 'system';
}

for (const p of Object.values(PREFS)) p.choice = readChoice(p);

/** True when the preference is in effect: chosen by the visitor, or asked for by the device. */
export function prefers(name: PreferenceName): boolean {
    const p = PREFS[name];
    return p.choice === 'on' || (p.choice === 'system' && p.system());
}

/** True when the visitor turned the preference off themselves, against the device. */
export function chosenOff(name: PreferenceName): boolean {
    return PREFS[name].choice === 'off';
}

/** True when motion should be reduced. */
export function reducedMotion(): boolean {
    return prefers('motion');
}

/** True when the visitor wants stronger contrast. */
export function moreContrast(): boolean {
    return prefers('contrast');
}

/** True when the visitor chose to save data, or the device or browser asks for it. */
export function saveData(): boolean {
    return prefers('data');
}

function apply(): void {
    for (const p of Object.values(PREFS)) {
        document.documentElement.classList.toggle(p.className, p.choice === 'on' || (p.choice === 'system' && p.system()));
    }
}

/** Flip a preference and remember it. Choosing what the device already asks for means "follow the device" again. */
export function togglePreference(name: PreferenceName): void {
    const p = PREFS[name];
    const next = !prefers(name);
    const matchesSystem = next === p.system();
    try {
        if (matchesSystem) localStorage.removeItem(p.key);
        else localStorage.setItem(p.key, next ? p.on : p.off);
    }
    catch {
        // Storage blocked: the choice lasts for this visit.
    }
    p.choice = matchesSystem ? 'system' : next ? 'on' : 'off';
    apply();
}

/** Switch between reduced and full motion. */
export function toggleMotion(): void {
    togglePreference('motion');
}

/** Follow the device settings live, unless the visitor made their own choice. */
export function watchPreferences(onChange: () => void): void {
    apply();
    for (const p of Object.values(PREFS)) {
        p.query?.addEventListener('change', () => {
            if (p.choice !== 'system') return;
            apply();
            onChange();
        });
    }
}

/** Older name, kept for callers that only care about motion. */
export const watchMotion = watchPreferences;
