/** Registries that let each page module add its own click actions, field handlers and form handlers. */
import type { CoffeeId } from './types.ts';

// ---------------------------------------------------------------------------
// Event registries
// ---------------------------------------------------------------------------
/** What a click handler receives: the clicked [data-act] element and its data attributes. */
export interface ActionContext { el: HTMLElement; event: MouseEvent; id: CoffeeId; val: string; key: string }
type Action = (ctx: ActionContext) => void;
export const actions: Record<string, Action> = {};
/** Each module adds the handlers for the data-act buttons it renders. */
export function registerActions(map: Record<string, Action>): void {
    Object.assign(actions, map);
}
type FieldHandler = (input: HTMLInputElement, name: string) => void;
const inputHandlers: [attribute: string, handler: FieldHandler][] = [];
const changeHandlers: [attribute: string, handler: FieldHandler][] = [];
/** A form handler may return a short result: when a browser agent submitted the form (WebMCP), it is handed back as the tool's output. */
const formHandlers: Record<string, () => unknown> = {};
/** Handle input events from fields that carry this data attribute (its value is passed as name). */
export function onFieldInput(attribute: string, handler: FieldHandler): void {
    inputHandlers.push([attribute, handler]);
}
/** Handle change events from fields that carry this data attribute. */
export function onFieldChange(attribute: string, handler: FieldHandler): void {
    changeHandlers.push([attribute, handler]);
}
/** Handle the submit of a form with this data-form name. */
export function onFormSubmit(name: string, handler: () => unknown): void {
    formHandlers[name] = handler;
}
function dispatchField(handlers: [string, FieldHandler][], event: Event): void {
    const input = event.target as HTMLInputElement;
    for (const [attribute, handler] of handlers) {
        const name = input.getAttribute(attribute);
        if (name) {
            handler(input, name);
            return;
        }
    }
}
document.addEventListener("submit", (event) => {
    const form = (event.target as HTMLElement).getAttribute("data-form");
    if (form) {
        event.preventDefault();
        const result = formHandlers[form]?.();
        const agent = event as SubmitEvent & { agentInvoked?: boolean; respondWith?: (answer: Promise<unknown>) => void };
        if (agent.agentInvoked && typeof agent.respondWith === "function") {
            agent.respondWith(Promise.resolve(result ?? "Submitted."));
        }
    }
});
document.addEventListener("input", (event) => dispatchField(inputHandlers, event));
document.addEventListener("change", (event) => dispatchField(changeHandlers, event));

/** Input types that have a text selection (the HTML standard's list); setSelectionRange
    throws on the others, such as email and number. */
const SELECTABLE = new Set(["text", "search", "url", "tel", "password"]);

/**
 * Put a reformatted value back into a field the visitor is typing in (card numbers get
 * spaces, expiry dates a slash) without throwing the caret to the end: it keeps its
 * distance from the end of the text. Fields whose value did not change are left alone,
 * since re-rendering keeps the focused element.
 */
export function keepFieldValue(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    if (document.activeElement !== input) {
        input.focus();
    }
    if (input.value === value) {
        return;
    }
    const selectable = input instanceof HTMLTextAreaElement || SELECTABLE.has(input.type);
    const fromEnd = selectable && input.selectionEnd != null ? input.value.length - input.selectionEnd : 0;
    input.value = value;
    if (selectable) {
        const caret = Math.max(0, value.length - fromEnd);
        input.setSelectionRange(caret, caret);
    }
}
