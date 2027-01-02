import { largest } from "./fit.js";

const LARGEST = 1000;

/** Text in an element with the class `fitText` gets as large as it can. */
export function fitTexts(deck) {
    const waiting = new Set(
        deck.getSlidesElement().querySelectorAll(".fitText"),
    );
    if (waiting.size === 0) return;
    const fit = () => {
        for (const element of waiting) {
            // Hidden slides have no size yet.
            if (!element.getClientRects().length) continue;
            waiting.delete(element);
            const size = largest(1, LARGEST, (value) => {
                element.style.fontSize = `${value}px`;
                return element.scrollHeight <= element.offsetHeight;
            });
            element.style.fontSize = `${size ?? 1}px`;
        }
    };
    // Text has another size before its font is there.
    document.fonts.ready.then(() => {
        fit();
        deck.on("slidechanged", fit);
        deck.on("pdf-ready", fit);
    });
}
