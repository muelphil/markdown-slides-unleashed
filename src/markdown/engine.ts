import {
    type RawSlide,
    splitSlides,
    withoutLastSeparator,
} from "../core/deck/split";
import { codeRanges } from "../core/syntax/ranges";
import {
    readAnnotation,
    resolveBackgrounds,
    writeAnnotation,
} from "./annotations";
import { type Attributes, expandShorthands, take } from "./attributes";
import { protectCode, replaceCode } from "./code";
import { includeNotes } from "./includes";
import { type Position, SlideCounter } from "./numbers";
import { drawChart } from "./steps/chart";
import { renderFootnotes } from "./steps/footnotes";
import { renderFragments } from "./steps/fragments";
import { renderGrids, wrapInCanvas } from "./steps/grids";
import { keepMath } from "./steps/math";
import { renderMedia } from "./steps/media";
import {
    closeTags,
    removeBlockIds,
    renderBlocks,
    renderEmojis,
    renderLinks,
    renderMarks,
} from "./steps/text";
import { fillTemplate, splitNotes } from "./templates";
import type { MarkdownHost, MarkdownOptions, SlideContext } from "./types";
import { Vault } from "./vault";

export interface RenderedSlide {
    /** Separator before the slide. Empty for the first one. */
    lead: string;
    /** Reveal position, counted from 0. */
    h: number;
    v: number;
    /** Markdown with HTML, and the settings of the slide in front. */
    text: string;
    notes: string;
    /** What starts the notes, such as `note:`. Empty without notes. */
    marker: string;
}

interface Content {
    text: string;
    notes: string;
    marker: string;
    grids: number;
}

const TRANSPARENT =
    "<style>\nbody {\n\tbackground-color: rgba(0,0,0,0) !important;\n}\n</style>\n";

/**
 * Turns the Markdown of a compiled deck into the Markdown that reveal.js reads.
 * It remembers each slide, so that only those that changed are rendered again.
 */
export class MarkdownEngine {
    private contents = new Map<string, Content>();
    private usedOptions = "";
    /** Addresses of the files on all slides so far. */
    readonly media = new Set<string>();

    constructor(private readonly host: MarkdownHost) {}

    /** Forget slides, because links may lead to other files. */
    clear(): void {
        this.contents.clear();
    }

    process(markdown: string, options: MarkdownOptions): string {
        return this.render(markdown, options).map(asText).join("");
    }

    /** Something that is not a slide, such as an overlay. */
    renderPart(markdown: string, options: MarkdownOptions): string {
        const source = protectCode(includeNotes(markdown, this.host));
        const part = renderContent(source, {
            ...this.context(options),
            options: { ...options, enableDrop: false },
        });
        return asText({ lead: "", ...part });
    }

    private context(options: MarkdownOptions): SlideContext {
        return { host: this.host, options, nextGrid: 0, media: this.media };
    }

    render(markdown: string, options: MarkdownOptions): RenderedSlide[] {
        const context = this.context(options);
        const known = this.known(options);
        this.contents = new Map();

        const source = protectCode(includeNotes(markdown, this.host));
        const slides = splitSlides(withoutLastSeparator(source, options), {
            ...options,
            notesSeparator: undefined,
            // The compiler did this. Its slides can have more headings.
            splitAtHeadings: false,
        });
        const counter = new SlideCounter(
            slides.length,
            options.slideNumberFormat || undefined,
        );
        return slides.map((slide, index) => {
            const { settings, text } = this.open(slide, options);
            const numbered = counter.next(text, positionOf(slides, index));
            const content = this.content(numbered.text, context, known);
            const comment = describe(settings, numbered.styles, context);
            const isFirst = index === 0 && options.bg === "transparent";
            return {
                lead: slide.lead,
                h: slide.h,
                v: slide.v,
                text: `${isFirst ? TRANSPARENT : ""}${comment}${content.text && `\n${content.text}`}`,
                notes: content.notes,
                marker: content.marker,
            };
        });
    }

    /** What is left from the last time, if the options are the same. */
    private known(options: MarkdownOptions): Map<string, Content> {
        const key = JSON.stringify(options);
        if (key !== this.usedOptions) this.contents.clear();
        this.usedOptions = key;
        return this.contents;
    }

    private open({ source }: RawSlide, options: MarkdownOptions) {
        const { text, settings } = fillTemplate(source, options, this.host);
        if (take(settings.others, "skip") === "true") {
            settings.others.set("data-visibility", "hidden");
            return { settings, text: "" };
        }
        // Values of the deck can have code, too.
        return { settings, text: protectCode(text) };
    }

    private content(
        source: string,
        context: SlideContext,
        known: Map<string, Content>,
    ): Content {
        const key = `${context.nextGrid}\n${source}`;
        let content = known.get(key);
        if (content) {
            context.nextGrid += content.grids;
        } else {
            const first = context.nextGrid;
            const parts = renderContent(source, context);
            content = { ...parts, grids: context.nextGrid - first };
        }
        this.contents.set(key, content);
        return content;
    }
}

/** A slide as it was written: notes are below it. */
function asText({
    lead,
    text,
    marker,
    notes,
}: Omit<RenderedSlide, "h" | "v">): string {
    return `${lead}${text}${marker && `\n\n${marker}${notes}`}`;
}

/** Everything of a slide but its settings. */
function renderContent(
    source: string,
    context: SlideContext,
): Omit<Content, "grids"> {
    const { host, options } = context;
    const vault = new Vault();
    const { body, marker, notes } = splitNotes(
        keepUntouched(source, context, vault),
        options,
    );
    const render = (text: string) => {
        const own = renderMarks(renderEmojis(closeTags(text)));
        const media = renderMedia(renderBlocks(own), context, vault);
        return removeBlockIds(renderLinks(media, context));
    };
    const steps = renderFragments(render(renderFootnotes(body)), vault);
    const grids = renderGrids(steps, context);
    const slide =
        options.enableDrop === false ? grids : wrapInCanvas(grids, context);
    const finish = (text: string) =>
        replaceCode(vault.restore(text), "chart", (chart) =>
            drawChart(
                chart,
                (text) => host.parseYaml(text),
                options.chartColors,
            ),
        );
    return { text: finish(slide), marker, notes: finish(render(notes)) };
}

/** Put code, comments, styles, scripts and math aside. */
function keepUntouched(
    source: string,
    context: SlideContext,
    vault: Vault,
): string {
    let text = "";
    let cursor = 0;
    for (const { start, end } of codeRanges(source)) {
        text += source.slice(cursor, start);
        text += vault.keep(source.slice(start, end));
        cursor = end;
    }
    text += source.slice(cursor);
    text = text
        .replace(/<!--[\s\S]*?-->/g, (comment) => {
            const attributes = readAnnotation(comment, context);
            if (!attributes) return vault.keep(comment);
            const annotation = writeAnnotation("element", attributes);
            return vault.keep(annotation, attributes);
        })
        .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, (element) =>
            vault.keep(element),
        );
    return keepMath(text, vault);
}

/** The comment that reveal.js reads the settings of a slide from. */
function describe(
    settings: Attributes,
    numbers: string[],
    context: SlideContext,
): string {
    const { styles, classes, others } = settings;
    const { bg, enableDrop } = context.options;
    const hasOwn = [...others.keys()].some((name) =>
        /^(bg|data-background(-color)?)$/.test(name),
    );
    if (bg && !hasOwn) others.set("bg", bg);
    resolveBackgrounds(settings, context);
    expandShorthands(settings, "slide");
    styles.push(...numbers);
    if (enableDrop !== false) classes.push("drop");
    return writeAnnotation("slide", settings);
}

function positionOf(slides: RawSlide[], index: number): Position {
    const { h, v } = slides[index];
    const hasOthers = v > 0 || slides[index + 1]?.h === h;
    return { horizontal: h + 1, vertical: hasOthers ? v + 1 : 0 };
}
