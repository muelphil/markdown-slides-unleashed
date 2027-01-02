import { resolveBackgrounds } from "../annotations";
import {
    attribute,
    classAttribute,
    expandShorthands,
    otherAttributes,
    parseAttributes,
    styleAttribute,
    take,
} from "../attributes";
import { replacePairs } from "../pairs";
import { arrangeStyles, placeStyles } from "../placement";
import type { SlideContext } from "../types";

const GRID = /<grid((?:\s(?:"[^"]*"|'[^']*'|[^"'>])*)?)>|<\/grid>/g;
const CANVAS = 'absolute="true" drag="100 100" drop="topleft"';

/** `<grid drag="40 30" drop="5 10">…</grid>` is a box at a place. */
export function renderGrids(text: string, context: SlideContext): string {
    if (!text.includes("<grid")) return text;
    return replacePairs(text, GRID, ([, source]) => [
        openGrid(source, context),
        "</div>",
    ]);
}

/** A grid of the size of the slide, which its content is in. */
export function wrapInCanvas(text: string, context: SlideContext): string {
    return `${openGrid(CANVAS, context)}\n${text.trim()}\n</div>`;
}

function openGrid(source: string, context: SlideContext): string {
    const attributes = parseAttributes(source);
    const { styles, classes, others } = attributes;
    resolveBackgrounds(attributes, context);
    expandShorthands(attributes, "grid");
    // Themes style classes such as `card` on blocks.
    if (others.has("data-se-grid") && classes.length > 0) classes.push("block");
    const place = placeStyles(attributes, context.options);
    if (place) {
        const isCentered = context.options.center !== false;
        styles.push(...place, ...arrangeStyles(attributes, isCentered));
    }
    const step = take(others, "data-fragment-index");
    const parts = [
        classAttribute(attributes),
        styleAttribute(attributes),
        ...otherAttributes(attributes),
        attribute("data-slides-grid", String(context.nextGrid++)),
        ...(step ? [attribute("data-fragment-index", step)] : []),
    ];
    return `<div ${parts.join(" ")}>\n`;
}
