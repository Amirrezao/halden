/**
 * Inlined into every page's head and run before the first paint: puts the saved theme and
 * display choices on <html>, so a dark-mode visitor never sees a light flash, a
 * reduced-motion visitor never sees the opening animations start, and a high-contrast
 * visitor gets the stronger palette from the first frame.
 */
import { CONTRAST_KEY, DATA_KEY, MOTION_KEY, THEME_KEY } from './core/storage-keys.ts';

const root = document.documentElement;
const prefers = (query: string): boolean => !!window.matchMedia && window.matchMedia(query).matches;
try {
    const theme = localStorage.getItem(THEME_KEY);
    if (theme === 'dark' || (theme !== 'light' && prefers('(prefers-color-scheme: dark)'))) {
        root.classList.add('theme-dark');
    }
    const motion = localStorage.getItem(MOTION_KEY);
    if (motion === 'reduce' || (motion !== 'full' && prefers('(prefers-reduced-motion: reduce)'))) {
        root.classList.add('motion-reduce');
    }
    const contrast = localStorage.getItem(CONTRAST_KEY);
    if (contrast === 'more' || (contrast !== 'normal' && prefers('(prefers-contrast: more)'))) {
        root.classList.add('contrast-more');
    }
    const data = localStorage.getItem(DATA_KEY);
    const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (data === 'save' || (data !== 'full' && (saveData || prefers('(prefers-reduced-data: reduce)')))) {
        root.classList.add('data-saver');
    }
}
catch {
    // Storage blocked: the app applies the device settings once it starts.
}
