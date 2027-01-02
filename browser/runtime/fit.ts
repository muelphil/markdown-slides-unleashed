import type { Deck } from "./types";

/** Below this height, nobody can read a diagram. */
const SMALLEST = 120;

/** Event of a diagram that has just been drawn */
export const DRAWN = "se-diagram-drawn";

/** The largest whole number that fits, or null when even the lowest does not. */
export function largest(
    lowest: number,
    highest: number,
    fits: (value: number) => boolean,
): number | null {
    if (!fits(lowest)) return null;
    let low = lowest;
    let high = highest;
    while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        if (fits(middle)) low = middle;
        else high = middle;
    }
    return low;
}

/**
 * Diagrams that are too high for the space on their slide get smaller, also in
 * columns and figures, where CSS cannot know how much space is left. Returns a
 * function that looks at slides again.
 */
export function fitDiagrams(deck: Deck): () => void {
    const done = new WeakSet<Element>();
    const { height } = deck.getConfig();
    let isReady = false;
    const fit = () => {
        if (!isReady) return;
        for (const slide of deck.getSlides()) {
            // Slides far from the current one are hidden, and have no size yet.
            if (done.has(slide) || !slide.getClientRects().length) continue;
            done.add(slide);
            fitSlide(slide, height);
        }
    };
    // Text has another size before its font is there.
    void document.fonts.ready.then(() => {
        isReady = true;
        fit();
        deck.on("slidechanged", fit);
        deck.on("pdf-ready", fit);
        // Mermaid needs longer than the start of the deck.
        deck.getRevealElement().addEventListener(DRAWN, (event) => {
            const target = event.target as Element;
            done.delete(target.closest(".slides section:not(.stack)"));
            fit();
        });
    });
    return fit;
}

const widths = new WeakMap<Element, string>();

function fitSlide(slide: HTMLElement, height: number): void {
    const diagrams = [
        ...slide.querySelectorAll<SVGSVGElement>(".mermaid > svg"),
    ].map((svg) => {
        const { width, height } = svg.viewBox.baseVal ?? {};
        // Start again from the size that it was drawn with.
        if (!widths.has(svg)) widths.set(svg, svg.style.maxWidth);
        svg.style.maxWidth = widths.get(svg);
        svg.style.removeProperty("max-height");
        return { svg, ratio: width / height, height: svg.clientHeight };
    });
    if (diagrams.length === 0) return;
    const boxes = [...slide.querySelectorAll("*")].filter(
        (element) =>
            !element.closest("svg") &&
            element.querySelector(".mermaid > svg") &&
            getComputedStyle(element).overflowY !== "visible",
    );
    const isTooMuch = () =>
        slide.scrollHeight > Math.max(height, slide.clientHeight) + 1 ||
        boxes.some((box) => box.scrollHeight > box.clientHeight + 1);

    if (isTooMuch()) {
        const limit = (value: number | null) => {
            for (const { svg } of diagrams) {
                svg.style.maxHeight = value ? `${value}px` : "";
            }
        };
        const highest = Math.max(...diagrams.map((item) => item.height));
        const best = largest(SMALLEST, highest, (value) => {
            limit(value);
            return !isTooMuch();
        });
        // When the text alone is too long, a small diagram is no help.
        limit(best);
    }
    // No empty space next to a diagram that got smaller
    for (const { svg, ratio } of diagrams) {
        const width = svg.clientHeight * ratio;
        if (width > 0 && width < svg.clientWidth - 1) {
            svg.style.maxWidth = `min(100%, ${width}px)`;
        }
    }
}
