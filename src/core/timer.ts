/** The brew timer. */
import { render } from './render.ts';
import { setState, state } from './state.ts';

/** The brew timer: interval handle and the current recipe length in seconds. */
export const brewTimer = { id: null as ReturnType<typeof setInterval> | null, target: 180 };

/** Called on every second the timer runs, and once when a fresh brew starts at 0:00. */
let tickCue: ((elapsed: number) => void) | null = null;
export function onTimerTick(fn: (elapsed: number) => void): void {
    tickCue = fn;
}

// ---------------------------------------------------------------------------
// Brew timer
// ---------------------------------------------------------------------------
export function toggleTimer() {
    if (state.running) {
        stopTimer();
        setState({ running: false });
        return;
    }
    stopTimer();
    if (state.elapsed >= brewTimer.target) {
        state.elapsed = 0;
    }
    const fresh = state.elapsed === 0;
    brewTimer.id = setInterval(() => {
        state.elapsed += 1;
        if (state.elapsed >= brewTimer.target) {
            stopTimer();
            state.running = false;
        }
        render();
        tickCue?.(state.elapsed);
    }, 1e3);
    setState({ running: true });
    if (fresh) tickCue?.(0);
}
export function stopTimer() {
    if (brewTimer.id) {
        clearInterval(brewTimer.id);
        brewTimer.id = null;
    }
}
export function resetTimer() {
    stopTimer();
    setState({ elapsed: 0, running: false });
}
