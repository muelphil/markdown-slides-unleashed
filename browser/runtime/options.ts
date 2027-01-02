import type { PageConfig } from "./types";

interface PageOptions {
    slidesUnleashed?: PageConfig;
    [name: string]: unknown;
}

/** What Reveal gets unless a deck says otherwise. */
export function withDefaults(options: PageOptions): PageOptions {
    const { base = "/", math } = options.slidesUnleashed ?? {};
    return {
        controls: true,
        progress: false,
        history: true,
        center: true,
        // Small frames would only show a part of the slide otherwise.
        minScale: 0.01,
        // Reveal shows narrow pages as one long one. A frame is not a phone.
        ...(window === window.parent ? {} : { scrollActivationWidth: 5 }),
        plugins: plugins(math),
        katex: { local: `${base}plugin/math/katex`, extensions: ["mhchem"] },
        mathjax3: {
            mathjax: `${base}plugin/math/mathjax/tex-chtml.js`,
            options: { enableMenu: false },
        },
        mermaid: { theme: hasLightBackground() ? "default" : "dark" },
        ...options,
    };
}

/** The page loads only what the deck needs. The order is that of the work. */
function plugins(math?: string) {
    const { RevealMath } = window;
    return [
        window.GridEditor,
        window.RevealHighlight,
        window.RevealZoom,
        math === "mathjax" ? RevealMath?.MathJax3 : RevealMath?.KaTeX,
        window.SlidesUnleashed,
        window.RevealChart,
    ].filter(Boolean);
}

/** For styles that depend on it, such as those of callouts. */
export function tagBackground(): void {
    const tone = hasLightBackground() ? "light" : "dark";
    document.body.classList.add(`has-${tone}-background`);
}

function hasLightBackground(): boolean {
    const color = getComputedStyle(document.documentElement)
        .getPropertyValue("--r-background-color")
        .trim();
    return isLight(color);
}

/** Any color that CSS knows. What is none counts as dark. */
function isLight(color: string): boolean {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return red * 0.299 + green * 0.587 + blue * 0.114 > 155;
}
