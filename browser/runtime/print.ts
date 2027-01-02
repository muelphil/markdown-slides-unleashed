import { WAITING } from "./diagrams";
import type { Deck } from "./types";

/** Something that never loads must not keep the window from opening. */
const LONGEST = 20_000;

/** Mermaid draws one after the other, and charts hide until their slide is there. */
const UNFINISHED = `.${WAITING}, canvas[data-chart][style*="visibility: hidden"]`;

const frame = () => new Promise(window.requestAnimationFrame);
const pause = (time: number) =>
    new Promise((resolve) => window.setTimeout(resolve, time));

/** Opens the print window once all pages are complete. */
export function printWhenReady(deck: Deck, root: HTMLElement): void {
    // An animation would be printed at its first moment.
    if (window.Chart) window.Chart.defaults.animation = false;
    const print = async () => {
        await Promise.race([allLoaded(root), pause(LONGEST)]);
        // What came last still has to be drawn.
        await frame();
        await frame();
        window.print();
    };
    deck.on("pdf-ready", () => void print());
}

async function allLoaded(root: HTMLElement): Promise<void> {
    await document.fonts.ready;
    await window.MathJax?.startup?.promise;
    const images = [...root.querySelectorAll("img"), ...backgrounds(root)].map(
        (image) =>
            // Broken ones are printed as such.
            image.decode().catch(() => {}),
    );
    await Promise.all(images);
    while (root.querySelector(UNFINISHED)) await pause(50);
}

/** Images of backgrounds, which cannot tell by themselves when they are there. */
function backgrounds(root: HTMLElement): HTMLImageElement[] {
    return [
        ...root.querySelectorAll<HTMLElement>(".slide-background-content"),
    ].flatMap(({ style }) =>
        [...style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(
            ([, url]) => Object.assign(new Image(), { src: url }),
        ),
    );
}
