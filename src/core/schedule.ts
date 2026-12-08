/**
 * Give the browser a chance to paint before carrying on.
 *
 * An interaction feels instant when its next frame comes quickly, so a handler should do
 * only what changes the screen, then yield, then do the rest (saving to storage, notes for
 * the picks, sounds). scheduler.yield() keeps our place at the front of the queue; where it
 * is missing, a zero timeout does the same job a little less politely.
 */
interface Scheduler { yield?: () => Promise<void> }

export function yieldToMain(): Promise<void> {
    const scheduler = (globalThis as { scheduler?: Scheduler }).scheduler;
    if (scheduler?.yield) return scheduler.yield();
    return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Run work after the next paint has had its chance. */
export function afterPaint(work: () => void): void {
    void yieldToMain().then(work);
}
