import type { Deck } from "./types";

/** Long enough for charts and other things that move when a slide comes. */
const PAUSE = 1000;

/**
 * Reveal keeps a few slides around the current one ready. It adds the next one
 * at the moment when the slide changes, which then takes noticeably longer.
 * This adds it before, while nothing happens.
 */
export function prepareAhead(deck: Deck, onAdded: () => void): void {
    let timer: number;
    const prepare = () => {
        const next = nextHidden(
            deck.getHorizontalSlides(),
            deck.getIndices().h,
        );
        if (!next || deck.isOverview()) return;
        deck.loadSlide(next);
        const first = next.querySelector<HTMLElement>(":scope > section");
        if (first) deck.loadSlide(first);
        // The browser would wait with this until the slide is shown.
        next.getBoundingClientRect();
        onAdded();
    };
    const wait = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(prepare, PAUSE);
    };
    deck.on("slidechanged", wait);
    deck.on("fragmentshown", wait);
    wait();
}

export const nextHidden = (slides: HTMLElement[], current: number) =>
    slides.slice(current + 1).find((slide) => slide.style.display === "none");
