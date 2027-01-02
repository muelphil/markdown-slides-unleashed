/*! Icons: Lucide (https://lucide.dev), (c) Lucide Icons and Contributors, ISC License. Some are from Feather, (c) Cole Bemis, MIT License. */

const IDLE = 2500;
/** Pixels that a finger may move in a tap. */
const TAP = 10;
/** Pixels around the icon where it opens. */
const NEAR = 60;

/** Draws an icon from the paths of a 24 px SVG, such as those of Lucide. */
export function createIcon(paths) {
    const template = document.createElement("template");
    template.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
    return template.content.firstElementChild;
}

const MORE =
    '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>';

/** How far the mouse is from a box, in pixels. */
export function distance({ left, right, top, bottom }, x, y) {
    const beside = Math.max(left - x, 0, x - right);
    const above = Math.max(top - y, 0, y - bottom);
    return Math.hypot(beside, above);
}

/**
 * Buttons in a corner, such as `bottomleft`. Moving the mouse shows only a
 * faint icon, which opens when the mouse comes near. A tap opens it as well.
 */
export function createToolbar(root, place) {
    const bar = document.createElement("div");
    bar.className = "se-toolbar";
    bar.dataset.place = place;
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Presentation");
    const more = document.createElement("button");
    more.type = "button";
    more.className = "se-toolbar-more";
    more.setAttribute("aria-label", "Show buttons");
    more.append(createIcon(MORE));
    bar.append(more);

    let timer;
    const show = (isOpen) => {
        bar.classList.add("is-visible");
        bar.classList.toggle("is-open", isOpen);
        clearTimeout(timer);
        timer = setTimeout(hide, IDLE);
    };
    const hide = () => {
        if (bar.matches(":hover, :focus-within")) show(true);
        else bar.classList.remove("is-visible", "is-open");
    };
    const move = ({ pointerType, clientX, clientY }) => {
        if (pointerType === "touch") return;
        const box = bar.getBoundingClientRect();
        show(distance(box, clientX, clientY) < NEAR);
    };
    // For the Tab key. The icon goes away, so the first button takes over.
    more.addEventListener("focus", () => {
        show(true);
        more.nextElementSibling?.focus();
    });
    // A swipe goes to another slide, and should not bring them up.
    let start = null;
    const press = (event) => {
        start = event.pointerType === "touch" ? event : null;
    };
    const lift = ({ clientX, clientY }) => {
        if (!start) return;
        const { clientX: x, clientY: y } = start;
        if (Math.hypot(clientX - x, clientY - y) < TAP) show(true);
        start = null;
    };
    const events = { pointermove: move, pointerdown: press, pointerup: lift };
    for (const [name, listener] of Object.entries(events)) {
        root.addEventListener(name, listener);
    }

    return {
        add({ icon, label, key, onClick }) {
            const button = document.createElement("button");
            button.type = "button";
            button.title = key ? `${label} (${key})` : label;
            button.setAttribute("aria-label", label);
            button.append(createIcon(icon));
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                // Otherwise the space bar presses it again.
                button.blur();
                onClick();
            });
            bar.append(button);
            if (!bar.isConnected) root.append(bar);
            return button;
        },
        remove() {
            clearTimeout(timer);
            for (const [name, listener] of Object.entries(events)) {
                root.removeEventListener(name, listener);
            }
            bar.remove();
        },
    };
}
