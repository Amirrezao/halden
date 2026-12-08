/** The document-level click handler and the actions available on every page. */
import { addToCart } from './cart.ts';
import { actions, registerActions } from './events.ts';
import { flyToBag, navigate } from './navigation.ts';
import { reducedMotion, toggleMotion, togglePreference } from './preferences.ts';
import { inTransition, runTransition } from './transitions.ts';
import { THEME_KEY } from './storage-keys.ts';
import { afterPaint } from './schedule.ts';
import { applyTheme, syncThemeButton } from './ui.ts';
import { backTarget, onRendered, render } from './render.ts';
import { bagView, setState, state } from './state.ts';
import type { CoffeeId, Route } from './types.ts';

// ---------------------------------------------------------------------------
// Click actions
// ---------------------------------------------------------------------------
document.addEventListener("click", (event) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>("[data-act]");
    if (!el) {
        return;
    }
    if (el.tagName === "A") {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) {
            return;
        }
        event.preventDefault();
    }
    actions[el.getAttribute("data-act") ?? ""]?.({
        el,
        event,
        id: el.getAttribute("data-id") ?? "",
        val: el.getAttribute("data-val") ?? "",
        key: el.getAttribute("data-key") ?? "",
    });
});
// Elements that act as buttons without being <button> (segments of the flavour wheel)
// answer Enter and Space like a button does.
document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const el = event.target instanceof Element ? event.target : null;
    if (!el || el.tagName === "BUTTON" || el.tagName === "A" || el.getAttribute("role") !== "button" || !el.hasAttribute("data-act")) return;
    event.preventDefault();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
});
registerActions({
    back: () => {
        if (state.route === "checkout" && state.step > 1) {
            navigate("checkout", { step: state.step - 1, err: "" });
            return;
        }
        const target = backTarget();
        if (state.hist.length) {
            state.hist.pop();
        }
        navigate(target.route, { pid: target.pid, __back: true, __y: target.y || 0, __to: target.to });
    },
    home: () => {
        navigate("home");
    },
    go: ({ event, val }) => {
        // "growers#grower-c3" opens a page and then scrolls to a part of it.
        event.preventDefault();
        const [route, part] = val.split("#");
        navigate(route as Route);
        if (part) {
            // Wait for the new page and its transition, then go to the part.
            let tries = 0;
            const go = () => {
                const target = document.getElementById(part);
                if ((!target || inTransition()) && tries++ < 60) {
                    setTimeout(go, 50);
                    return;
                }
                setTimeout(() => target?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }), 120);
            };
            go();
        }
    },
    shop: () => {
        navigate("shop");
    },
    brew: () => {
        navigate("brew");
    },
    about: () => {
        navigate("about");
    },
    match: () => {
        navigate("home");
        setTimeout(() => {
            const section = document.getElementById("match");
            if (section) {
                section.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
            }
        }, 60);
    },
    cart: () => {
        navigate("cart");
    },
    checkout: () => {
        navigate("checkout", { step: 1 });
    },
    open: ({ el, id }) => {
        withViewTransition(el, () => {
            bagView.idle = true;
            bagView.angle = -28;
            navigate("product", { pid: id, pView: "photo", pQty: 1, pSize: "250", pSub: false, pGrind: "Whole bean", rvStars: 0, rvMsg: "", rvErr: "", rvText: "" });
        });
    },
    quickadd: ({ el, id }) => {
        const quickRect = el.getBoundingClientRect();
        addToCart(id, "250", "Whole bean", false, 1);
        flyToBag({ getBoundingClientRect: () => quickRect });
    },
    flight: () => {
        navigate("home");
        setTimeout(() => {
            const section = document.getElementById("flight");
            if (section) {
                section.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
            }
        }, 60);
    },
    promoclose: () => {
        setState({ promo: false });
    },
    qv: ({ id }) => {
        quickViewReturnId = id;
        // The card's photo grows into the dialog's photo.
        morphPhoto(cardPhoto(id), ".qv .art", ["qv", "qv-open"], () => {
            document.body.style.overflow = "hidden";
            setState({ qv: id, qvSize: "250" });
            document.querySelector<HTMLElement>(".qv-x")?.focus();
        });
    },
    qvclose: () => {
        closeQuickView();
    },
    qvsize: ({ val }) => {
        setState({ qvSize: val });
    },
    qvadd: ({ el }) => {
        const qvRect = el.getBoundingClientRect();
        const qvId = state.qv;
        // One render, not two: closing the quick view redraws the page with the new bag.
        addToCart(qvId!, state.qvSize, "Whole bean", false, 1, false);
        closeQuickView(false);
        // The dot takes off after the bag count has been painted, not in the same frame.
        afterPaint(() => flyToBag({ getBoundingClientRect: () => qvRect }));
    },
    account: () => {
        navigate("account");
    },
    roast: () => {
        navigate("roast", { batchErr: "" });
    },
    batchtry: ({ val }) => {
        navigate("roast", { batch: val, batchErr: "", batchHit: val });
    },
    motion: () => {
        toggleMotion();
        render();
        document.querySelector<HTMLElement>('[data-act="pref"][data-val="motion"]')?.focus();
    },
    pref: ({ val }) => {
        if (val !== 'motion' && val !== 'contrast' && val !== 'data') return;
        togglePreference(val);
        render();
        document.querySelector<HTMLElement>('[data-act="pref"][data-val="' + val + '"]')?.focus();
    },
    theme: () => {
        // No full render: the class on <html> does the work, and the button follows it.
        state.theme = state.theme === "dark" ? "light" : "dark";
        // Switch in one step: hundreds of colour transitions starting at once would make
        // the next frame late on a phone. Transitions come back after the switch is painted.
        const root = document.documentElement;
        root.classList.add("theme-switching");
        applyTheme();
        requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
        syncThemeButton();
        afterPaint(() => {
            try {
                localStorage.setItem(THEME_KEY, state.theme);
            }
            catch {
            }
        });
    },
});

// ---------------------------------------------------------------------------
// Product photo transition and quick view
// ---------------------------------------------------------------------------
let quickViewReturnId: CoffeeId | null = null;
/** Morph the clicked product photo into the product page, inside a forward page transition. */
function withViewTransition(source: Element, update: () => void) {
    const art = source.querySelector ? source.querySelector<HTMLElement>(".art") : null;
    document.querySelectorAll<HTMLElement>(".b3-wrap").forEach((wrap) => {
        wrap.style.viewTransitionName = "";
    });
    if (art) {
        art.style.viewTransitionName = "pimg";
    }
    const transition = runTransition({
        types: ["page", "page-forward", "photo"],
        update: () => {
            if (art) {
                art.style.viewTransitionName = "";
            }
            update();
            const wrap = document.querySelector<HTMLElement>(".b3-wrap");
            if (wrap && art) {
                wrap.style.viewTransitionName = "pimg";
            }
        },
    });
    const clear = () => {
        const wrap = document.querySelector<HTMLElement>(".b3-wrap");
        if (wrap) {
            wrap.style.viewTransitionName = "";
            if (!wrap.getAttribute("style")) {
                wrap.removeAttribute("style");
            }
        }
    };
    if (transition) {
        transition.finished.then(clear, clear);
    }
    else if (art) {
        art.style.viewTransitionName = "";
        clear();
    }
}
function closeQuickView(morph = true) {
    const returnId = quickViewReturnId;
    quickViewReturnId = null;
    if (!morph) {
        // Closing after "Add to bag": the dot flying to the bag is the animation, so skip
        // the photo morph and its page snapshot, which would hold up the next frame.
        // Focus moves back once that frame is out.
        document.body.style.overflow = "";
        setState({ qv: null });
        if (returnId) {
            afterPaint(() => document.querySelector<HTMLElement>('[data-act="qv"][data-id="' + returnId + '"]')?.focus());
        }
        return;
    }
    // The dialog's photo shrinks back into its card.
    morphPhoto(document.querySelector<HTMLElement>(".qv .art"), returnId ? cardSelector(returnId) : null, ["qv", "qv-close"], () => {
        document.body.style.overflow = "";
        setState({ qv: null });
        if (returnId) {
            document.querySelector<HTMLElement>('[data-act="qv"][data-id="' + returnId + '"]')?.focus();
        }
    });
}
const cardSelector = (id: CoffeeId) => '[data-act="open"][data-id="' + id + '"] .art';
const cardPhoto = (id: CoffeeId) => document.querySelector<HTMLElement>(cardSelector(id));
/** Run an update in a view transition where one photo turns into another: the "from"
    photo is named before the change and the "to" photo after it, so the browser morphs
    one into the other. Names are cleared when the transition ends. */
function morphPhoto(from: HTMLElement | null, toSelector: string | null, types: string[], update: () => void) {
    const name = "qv-photo";
    if (from) {
        from.style.viewTransitionName = name;
    }
    let to: HTMLElement | null = null;
    const transition = runTransition({
        types,
        update: () => {
            if (from) {
                from.style.viewTransitionName = "";
            }
            update();
            to = toSelector ? document.querySelector<HTMLElement>(toSelector) : null;
            if (to && from) {
                to.style.viewTransitionName = name;
            }
        },
    });
    const clear = () => {
        for (const el of [from, to]) {
            if (el) {
                el.style.viewTransitionName = "";
                if (!el.getAttribute("style")) {
                    el.removeAttribute("style");
                }
            }
        }
    };
    if (transition) {
        transition.finished.then(clear, clear);
    }
    else {
        clear();
    }
}

// ---------------------------------------------------------------------------
// Keyboard, forms and fields
// ---------------------------------------------------------------------------
// The quick view is a native modal dialog: the browser traps focus, makes the page
// behind inert and turns Escape into a "cancel" event, which we route to the closing animation.
onRendered(() => {
    const dialog = document.querySelector<HTMLDialogElement>("dialog.qv-wrap");
    if (dialog && !dialog.open) {
        dialog.showModal();
    }
});
document.addEventListener("cancel", (event) => {
    if ((event.target as Element).matches?.("dialog.qv-wrap")) {
        event.preventDefault();
        closeQuickView();
    }
}, true);
