import { morphChildren } from "./morph.js";
import { fill as fillWith } from "./slides.js";

/**
 * Content above the slides that stays in place while slides change, such as a
 * section bar. It lives inside `.slides`, so it scales with them.
 */
export function createOverlay(deck, { slides = [], theme }) {
    const parse = createParser();
    // By number: Reveal moves slides into pages for print, so their position
    // in the document says nothing there.
    const infoOf = (slide) =>
        slides.find(
            ({ index }) =>
                String(index) === slide.getAttribute("data-se-index"),
        );
    const fill = (element, slide, update) => {
        const info = infoOf(slide);
        // The slide's custom properties and theme apply to its overlay.
        for (const name of ["data-se-index", "data-se-theme"]) {
            const value = slide.getAttribute(name);
            if (value === null) element.removeAttribute(name);
            else element.setAttribute(name, value);
        }
        element.hidden = !info?.overlay;
        if (info?.overlay) update(element, parse(info.overlay));
    };

    deck.on("ready", () => {
        tagBackgrounds(deck, theme);
        if (!slides.some(({ overlay }) => overlay)) return;
        if (deck.isPrintView()) {
            const print = () => addToPages(deck, fill);
            if (document.querySelector(".pdf-page")) print();
            else deck.on("pdf-ready", print);
            return;
        }
        const element = createElement();
        deck.getSlidesElement().append(element);
        const update = (slide) =>
            slide &&
            fill(element, slide, (el, next) => morphChildren(el, next));
        update(deck.getCurrentSlide());
        deck.on("slidechanged", ({ currentSlide }) => update(currentSlide));
        keepImages(slides.map(({ overlay }) => parse(overlay ?? "")));
    });
}

/** Loaded now, so that a logo does not come a moment after its slide. */
function keepImages(overlays) {
    const sources = new Set();
    for (const overlay of overlays) {
        for (const image of overlay.querySelectorAll("img[src]")) {
            image.decoding = "sync";
            sources.add(image.src);
        }
    }
    keptImages = [...sources].map((source) => {
        const image = new Image();
        image.src = source;
        // One that is missing is a broken image on its slide, too.
        image.decode().catch(() => {});
        return image;
    });
}

/** Browsers forget images that nothing refers to. */
let keptImages = [];

function createElement() {
    const element = document.createElement("div");
    element.className = "se-overlay";
    return element;
}

/** Most slides have the same overlay. */
function createParser() {
    const cache = new Map();
    return (html) => {
        if (!cache.has(html)) {
            cache.set(html, fillWith(document.createElement("div"), html));
        }
        return cache.get(html);
    };
}

/** Lets a theme style the whole screen while one of its slides is shown. */
function tagBackgrounds(deck, deckTheme) {
    for (const slide of deck.getSlides()) {
        const { h, v } = deck.getIndices(slide);
        const background = deck.getSlideBackground(h, v);
        for (const name of ["data-se-index", "data-se-theme"]) {
            const value = slide.getAttribute(name);
            if (background && value) background.setAttribute(name, value);
        }
        const ownTheme = slide.getAttribute("data-se-theme") !== deckTheme;
        if (background && ownTheme && !background.style.background) {
            background.style.backgroundColor = "var(--r-background-color)";
        }
    }
}

/** Printed slides need their own copy, because all are visible at once. */
function addToPages(deck, fill) {
    const { width, height, margin } = deck.getConfig();
    for (const page of document.querySelectorAll(".pdf-page")) {
        const slide = page.querySelector("section[data-se-index]");
        if (!slide || page.querySelector(".se-overlay")) continue;
        const element = createElement();
        Object.assign(element.style, {
            width: `${width}px`,
            height: `${height}px`,
            // In pixels, because Chrome misplaces percentages in print.
            inset: `${(height * margin) / 2}px auto auto ${(width * margin) / 2}px`,
        });
        fill(element, slide, (el, next) => {
            el.innerHTML = next.innerHTML;
        });
        page.append(element);
    }
}
