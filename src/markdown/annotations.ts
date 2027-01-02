import {
    type Attributes,
    attributeText,
    expandShorthands,
    mergeAttributes,
    parseAttributes,
} from "./attributes";
import { mediaAddress } from "./links";
import { placeStyles } from "./placement";
import type { SlideContext } from "./types";

/** `<!-- slide … -->`, and `<!-- .slide: … -->` as in reveal.js. */
const SLIDE = /<!--\s*\.?slide\b:?([\s\S]*?)-->/g;
const ELEMENT = /^<!--\s*\.?element\b:?([\s\S]*)-->$/;
const WIKILINK = /^!?\[\[([^|]+?)(?:\|.*)?\]\]$/;

/** The settings of a slide, and its text without them. */
export function takeSlideSettings(source: string): {
    text: string;
    settings: Attributes;
} {
    let settings = parseAttributes("");
    const text = source.replace(SLIDE, (_, attributes: string) => {
        settings = mergeAttributes(settings, parseAttributes(attributes));
        return "";
    });
    return { text, settings };
}

/** The annotation in a comment, or null for other comments. */
export function readAnnotation(
    comment: string,
    context: SlideContext,
): Attributes | null {
    const source = ELEMENT.exec(comment)?.[1];
    if (source === undefined) return null;
    const attributes = parseAttributes(source);
    resolveBackgrounds(attributes, context);
    const place = placeStyles(attributes, context.options);
    expandShorthands(attributes, "element");
    attributes.styles.push(...(place ?? []));
    return attributes;
}

export function writeAnnotation(
    type: "element" | "slide",
    attributes: Attributes,
): string {
    return `<!-- .${type}: ${attributeText(attributes)} -->`;
}

/** Backgrounds can be links, such as `bg="[[a.jpg]]"`. */
export function resolveBackgrounds(
    { others }: Attributes,
    context: SlideContext,
): void {
    for (const [name, value] of others) {
        if (!/^(bg|data-background)/.test(name)) continue;
        const link = WIKILINK.exec(value)?.[1];
        if (link) others.set(name, mediaAddress(link, context));
    }
}
