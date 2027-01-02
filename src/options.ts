import { isDict, toText } from "./core/types";
import type { MarkdownOptions } from "./markdown/types";
import type { Settings } from "./settings";

/** A deck's options: its properties, above the settings and the defaults. */
export interface DeckOptions extends MarkdownOptions {
    title: string;
    theme: string;
    highlightTheme: string;
    css: string | string[];
    remoteCSS: string | string[];
    scripts: string | string[];
    remoteScripts: string | string[];
    margin: number;
    transition: string;
    transitions?: boolean;
    mathEngine: "katex" | "mathjax";
    diagramRenderer?: "pele" | "mermaid";
    editMode?: boolean;
    toolbar?: boolean | string;
    noteSteps?: boolean;
    commentNotes?: boolean;
    noteClicks?: boolean;
    splitAtHeadings?: boolean;
    /** Length of the talk: seconds (500), minutes (45m) or hours (1h30m). */
    timeForPresentation?: string | number;
}

export const DEFAULT_OPTIONS: DeckOptions = {
    title: "",
    theme: "black",
    highlightTheme: "zenburn",
    css: "",
    remoteCSS: "",
    scripts: "",
    remoteScripts: "",
    width: 960,
    height: 700,
    margin: 0.04,
    transition: "none",
    mathEngine: "katex",
    separator: "\r?\n---\r?\n",
    verticalSeparator: "\r?\n--\r?\n",
    notesSeparator: "note:",
    slideNumberFormat: "c",
};

/** What reveal.js takes from a deck: https://revealjs.com/config */
const FOR_REVEAL = [
    "width height margin minScale maxScale center disableLayout display",
    "controls controlsTutorial controlsLayout controlsBackArrows progress",
    "slideNumber showSlideNumber hashOneBasedIndex hash respondToHashChanges",
    "history keyboard keyboardCondition overview touch loop rtl navigationMode",
    "shuffle fragments fragmentInURL embedded help pause showNotes",
    "autoPlayMedia preloadIframes autoAnimate autoAnimateMatcher",
    "autoAnimateEasing autoAnimateDuration autoAnimateUnmatched autoSlide",
    "autoSlideStoppable autoSlideMethod defaultTiming mouseWheel previewLinks",
    "postMessage postMessageEvents focusBodyOnPageVisibilityChange transition",
    "transitionSpeed backgroundTransition pdfMaxPagesPerSlide",
    "pdfSeparateFragments pdfPageHeightOffset viewDistance",
    "mobileViewDistance hideInactiveCursor hideCursorTime mermaid editMode",
].flatMap((line) => line.split(" "));

/** Settings that are empty leave the default. */
export function deckOptions(
    settings: Settings,
    properties: unknown,
): DeckOptions {
    const set = Object.entries(settings).filter(
        ([, value]) => value !== "" && value !== null && value !== undefined,
    );
    return {
        ...DEFAULT_OPTIONS,
        ...Object.fromEntries(set),
        ...(isDict(properties) ? properties : {}),
    };
}

export function revealOptions(
    options: Record<string, unknown>,
): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const name of FOR_REVEAL) {
        if (options[name] !== undefined) result[name] = plain(options[name]);
    }
    // Reveal would still fade the background, behind text that is there.
    if (result.transition === "none") result.backgroundTransition ??= "none";
    return result;
}

/** Reveal calculates with what it gets, and YAML may have it in quotes. */
function plain(value: unknown): unknown {
    if (value === "true") return true;
    if (value === "false") return false;
    const isNumber = typeof value === "string" && /^-?\d*\.?\d+$/.test(value);
    return isNumber ? Number(value) : value;
}

/** Names in a list, or in a text with commas. */
export function nameList(value: unknown): string[] {
    const names = Array.isArray(value) ? value : toText(value).split(",");
    return names.map((name) => toText(name).trim()).filter(Boolean);
}

/** `500`, `45m` or `1h30m` in seconds. Null when it is something else. */
export function seconds(value: unknown): number | null {
    const text = toText(value).replace(/\s/g, "").toLowerCase();
    const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(text);
    if (!match) return null;
    const [hours, minutes, rest] = match.slice(1).map((n) => Number(n ?? 0));
    return hours * 3600 + minutes * 60 + rest || null;
}
