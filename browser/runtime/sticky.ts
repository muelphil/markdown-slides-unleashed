import type { Deck } from "./types";

const TITLE = ":is(h1, h2, h3, h4, [role=heading]):first-child";

/**
 * How much of an element is below the title, from its top. What covered the
 * title before somebody scrolled is meant to.
 */
export function covered(
    bottom: number,
    { top, height }: { top: number; height: number },
    scrolled: number,
): number {
    const hidden = Math.min(bottom - top, scrolled);
    return Math.max(0, Math.min(height, hidden));
}

/**
 * The title of a slide stays at the top when its content scrolls. The content
 * is cut off below it, because a title over a picture has no background that
 * could hide it.
 */
export function keepTitles(deck: Deck): void {
    const mark = () => {
        const slide = deck.getCurrentSlide();
        const titles: Iterable<HTMLElement> =
            slide?.querySelectorAll<HTMLElement>(TITLE) ?? [];
        for (const title of titles) {
            const { overflowY } = getComputedStyle(title.parentElement);
            const scrolls = ["auto", "scroll"].includes(overflowY);
            title.classList.toggle("se-sticky", scrolls);
            // A bar at the edge of the slide is outside of the space inside.
            const margin = Number.parseFloat(getComputedStyle(title).marginTop);
            title.style.top = scrolls ? `${Math.min(0, margin)}px` : "";
        }
    };
    const cut = (event: Event) => {
        const target = event.target as Element;
        const title = target.firstElementChild as HTMLElement | null;
        if (!title?.matches(".se-sticky")) return;
        const others = [...target.children].slice(1) as HTMLElement[];
        const box = title.getBoundingClientRect();
        // The slide is scaled, and styles are not.
        const scale = box.height / title.offsetHeight || 1;
        // Some themes draw a line below the title.
        const space = Number.parseFloat(getComputedStyle(title).marginBottom);
        const bottom = box.bottom + (space * scale) / 2;
        const cuts = others.map((element) =>
            covered(
                bottom,
                element.getBoundingClientRect(),
                target.scrollTop * scale,
            ),
        );
        others.forEach((element, index) => {
            const size = cuts[index] / scale;
            // Shadows at the other sides stay.
            element.style.clipPath = size ? `inset(${size}px -99px -99px)` : "";
        });
    };
    mark();
    deck.on("slidechanged", mark);
    deck.getRevealElement().addEventListener("scroll", cut, {
        capture: true,
        passive: true,
    });
}
