/**
 * Native modal dialogs: showModal() gives the focus trap, the inert page behind,
 * Escape to close and focus returned to the opener, all from the browser.
 * closedby="any" adds a click outside to close; older Safari gets a small fallback.
 */
const lightDismissSupported = typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

export function openDialog(id: string): void {
    const dialog = document.getElementById(id) as HTMLDialogElement | null;
    if (!dialog || dialog.open) return;
    if (!lightDismissSupported && dialog.getAttribute('closedby') === 'any' && !dialog.dataset.dismiss) {
        dialog.dataset.dismiss = '1';
        dialog.addEventListener('click', (event) => {
            // A click on the backdrop lands on the dialog itself, outside its box.
            if (event.target !== dialog) return;
            const box = dialog.getBoundingClientRect();
            const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
            if (!inside) dialog.close();
        });
    }
    dialog.showModal();
}

export function closeDialog(id: string): void {
    const dialog = document.getElementById(id) as HTMLDialogElement | null;
    if (dialog?.open) dialog.close();
}
