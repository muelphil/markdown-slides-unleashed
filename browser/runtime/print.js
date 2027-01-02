import { WAITING } from "./diagrams.js";

/** Something that never loads must not keep the window from opening. */
const LONGEST = 20_000;

/** Mermaid draws one after the other, and charts hide until their slide is there. */
const UNFINISHED = `.${WAITING}, canvas[data-chart][style*="visibility: hidden"]`;

const frame = () => new Promise(requestAnimationFrame);
const pause = (time) => new Promise((resolve) => setTimeout(resolve, time));

/** Opens the print window once all pages are complete. */
export function printWhenReady(deck, root) {
    // An animation would be printed at its first moment.
    if (window.Chart) window.Chart.defaults.animation = false;
    deck.on("pdf-ready", async () => {
        await Promise.race([allLoaded(root), pause(LONGEST)]);
        // What came last still has to be drawn.
        await frame();
        await frame();
        window.print();
    });
}

async function allLoaded(root) {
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
function backgrounds(root) {
    return [...root.querySelectorAll(".slide-background-content")].flatMap(
        ({ style }) =>
            [...style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map(
                ([, url]) => Object.assign(new Image(), { src: url }),
            ),
    );
}
