import { morphChildren } from "./morph";
import { fill as fillWith } from "./slides";
import type { Deck, PageConfig, SlideInfo } from "./types";

type Fill = (
    element: HTMLElement,
    slide: Element,
    update: (element: HTMLElement, next: HTMLElement) => void,
) => void;

/**
 * Content above the slides that stays in place while slides change, such as a
 * section bar. It lives inside `.slides`, so it scales with them.
 */
export function createOverlay(
    deck: Deck,
    { slides = [], theme }: PageConfig,
): void {
    const parse = createParser();
    // By number: Reveal moves slides into pages for print, so their position
    // in the document says nothing there.
    const infoOf = (slide: Element): SlideInfo | undefined =>
        slides.find(
            ({ index }) =>
                String(index) === slide.getAttribute("data-se-index"),
        );
    const fill: Fill = (element, slide, update) => {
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
        const update = (slide: HTMLElement | null) =>
            slide &&
            fill(element, slide, (el, next) => morphChildren(el, next));
        update(deck.getCurrentSlide());
        deck.on("slidechanged", ({ currentSlide }) => update(currentSlide));
        keepImages(slides.map(({ overlay }) => parse(overlay ?? "")));
    });
}

/** Loaded now, so that a logo does not come a moment after its slide. */
function keepImages(overlays: HTMLElement[]): void {
    const sources = new Set<string>();
    for (const overlay of overlays) {
        for (const image of overlay.querySelectorAll<HTMLImageElement>(
            "img[src]",
        )) {
            image.decoding = "sync";
            sources.add(image.src);
        }
    }
    for (const source of sources) {
        const image = new Image();
        image.src = source;
        // One that is missing is a broken image on its slide, too.
        image.decode().catch(() => {});
        keptImages.push(image);
    }
}

/** Browsers forget images that nothing refers to. */
const keptImages: HTMLImageElement[] = [];

function createElement(): HTMLElement {
    const element = document.createElement("div");
    element.className = "se-overlay";
    return element;
}

/** Most slides have the same overlay. */
function createParser(): (html: string) => HTMLElement {
    const cache = new Map<string, HTMLElement>();
    return (html) => {
        if (!cache.has(html)) {
            cache.set(html, fillWith(document.createElement("div"), html));
        }
        return cache.get(html);
    };
}

/** Lets a theme style the whole screen while one of its slides is shown. */
function tagBackgrounds(deck: Deck, deckTheme?: string | null): void {
    for (const slide of deck.getSlides()) {
        const { h, v } = deck.getIndices(slide);
        const background = deck.getSlideBackground(h, v);
        for (const name of ["data-se-index", "data-se-theme"]) {
            const value = slide.getAttribute(name);
            if (background && value) background.setAttribute(name, value);
        }
        const ownTheme = slide.getAttribute("data-se-theme") !== deckTheme;
        if (background && ownTheme && !background.style.background) {
            background.classList.add("se-own-theme");
        }
    }
}

/** Printed slides need their own copy, because all are visible at once. */
function addToPages(deck: Deck, fill: Fill): void {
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
            el.replaceChildren(...next.cloneNode(true).childNodes);
        });
        page.append(element);
    }
}
