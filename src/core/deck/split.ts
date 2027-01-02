import { blank, codeRanges, fenceRanges, mathRanges } from "../syntax/ranges";
import { headingBreaks, isCover } from "./breaks";

export interface Separators {
    separator: string;
    verticalSeparator: string;
    notesSeparator?: string;
    /** `false`: `%%comments%%` are left out, and are not speaker notes. */
    commentNotes?: boolean;
    /** Each note takes a click, as if `[click]` was between them. */
    noteClicks?: boolean;
    /** H2 and H3 start slides, without a separator. */
    splitAtHeadings?: boolean;
    /** The theme has a title slide, and the deck a title for it. */
    cover?: { title: boolean } | null;
}

export interface RawSlide {
    /** 0-based Reveal position. */
    h: number;
    v: number;
    source: string;
    /** Offset of `source` in the deck's Markdown. */
    offset: number;
    /** Separator that precedes the slide. Empty for the first one. */
    lead: string;
    /** Separator that precedes the slide's vertical group. */
    groupLead: string;
    /** Reveal's link to the slide. */
    href: string;
}

/** Split on separators outside code fences, keeping the original separators. */
export function splitSlides(
    markdown: string,
    separators: Separators,
): RawSlide[] {
    const { separator, verticalSeparator } = separators;
    const masked = blank(markdown, fenceRanges(markdown));
    const slides: RawSlide[] = [];
    let h = 0;
    const groups = cut(masked, separator, 0).map(({ lead, ...group }) => ({
        lead,
        parts: cut(group.text, verticalSeparator, group.offset),
    }));
    for (const group of separators.splitAtHeadings
        ? splitAtHeadings(groups, markdown, separators)
        : groups) {
        let v = 0;
        for (const part of group.parts) {
            const end = part.offset + part.text.length;
            slides.push({
                h,
                v,
                source: markdown.slice(part.offset, end),
                offset: part.offset,
                lead: v === 0 ? group.lead : part.lead,
                groupLead: group.lead,
                href: "",
            });
            v++;
        }
        h++;
    }
    return slides;
}

/** At the very end, a separator does not start another slide. */
export function withoutLastSeparator(
    markdown: string,
    { separator, verticalSeparator }: Separators,
): string {
    // The last line of a note needs no line break to be a separator.
    if (markdown.endsWith("\n")) return markdown;
    for (const pattern of [separator, verticalSeparator].filter(Boolean)) {
        const last = new RegExp(`(?:${pattern})$`, "i").exec(`${markdown}\n`);
        if (last) return markdown.slice(0, last.index);
    }
    return markdown;
}

interface Part {
    text: string;
    offset: number;
    lead: string;
}

/** Slides below each other stay so, and get more of them. */
function splitAtHeadings(
    groups: { lead: string; parts: Part[] }[],
    markdown: string,
    { separator, cover }: Separators,
): { lead: string; parts: Part[] }[] {
    const written = groups.map(({ lead }) => lead);
    const between = ["\n---\n", ...written].find(
        (lead) => lead && separator && new RegExp(separator, "mi").test(lead),
    );
    return groups.flatMap(({ lead, parts }, h) => {
        const below = parts[1]?.lead ?? between;
        // Later steps split the slides again, at the same separators.
        if (!below) return [{ lead, parts }];
        const pieces = parts.flatMap((part, v) => {
            const source = markdown.slice(
                part.offset,
                part.offset + part.text.length,
            );
            const isTitle =
                h + v === 0 && !!cover && isCover(source, cover.title);
            const starts = [0, ...headingBreaks(source, isTitle)];
            return starts.map((start, index) => ({
                text: part.text.slice(start, starts[index + 1]),
                offset: part.offset + start,
                lead: index === 0 ? part.lead : below,
            }));
        });
        return parts.length > 1
            ? [{ lead, parts: pieces }]
            : pieces.map((piece, index) => ({
                  lead: index === 0 ? lead : below,
                  parts: [piece],
              }));
    });
}

/** Give the slides that are left their Reveal positions and links. */
export function renumber(slides: RawSlide[]): RawSlide[] {
    const groups = new Map<number, RawSlide[]>();
    for (const slide of slides) {
        const group = groups.get(slide.h);
        if (group) group.push(slide);
        else groups.set(slide.h, [slide]);
    }
    return [...groups.values()].flatMap((group, h) =>
        group.map((slide, v) => ({
            ...slide,
            h,
            v,
            lead: v > 0 ? slide.lead : h > 0 ? slide.groupLead : "",
            href: v > 0 ? `#/${h}/${v}` : `#/${h}`,
        })),
    );
}

export function joinSlides(slides: { lead: string; text: string }[]): string {
    return slides.map(({ lead, text }) => lead + text).join("");
}

/** Speaker notes start at a line that begins with the notes separator. */
export function notesPattern(notesSeparator = "note:"): string {
    return `^[ \\t]*(?:${notesSeparator})`;
}

/** The part after `note:`, and `%%comments%%` that have lines of their own. */
export function splitNotes(
    source: string,
    { notesSeparator, commentNotes = true, noteClicks }: Partial<Separators>,
): { body: string; marker: string; notes: string } {
    const separator = new RegExp(notesPattern(notesSeparator), "im");
    const standard = markerFor(separator, notesSeparator);
    const { text, comments } =
        commentNotes && standard
            ? takeComments(source)
            : { text: source, comments: [] };
    const match = separator.exec(blank(text, fenceRanges(text)));
    const start = match?.index ?? text.length;
    const end = start + (match?.[0].length ?? 0);
    const body = text.slice(0, start);
    const own = text.slice(end);
    if (comments.length === 0) {
        return { body, marker: text.slice(start, end), notes: own };
    }
    const notes = [
        ...comments.filter(({ at }) => at <= start),
        { text: own },
        ...comments.filter(({ at }) => at > start),
    ]
        // Reveal would look for the notes behind a second `note:`.
        .map((note) => note.text.replace(separator, "").trim())
        .filter(Boolean);
    return {
        body,
        marker: match?.[0] ?? standard,
        notes: `\n${notes.join(noteClicks ? "\n\n[click]\n\n" : "\n\n")}`,
    };
}

/** Text that the pattern of a deck finds, so that notes can start with it. */
function markerFor(pattern: RegExp, separator = ""): string {
    const plain = separator.replace(/\\(.)/g, "$1");
    return ["note:", plain].find((text) => pattern.test(text)) ?? "";
}

/** `at` is the place in the text without the comments. */
function takeComments(source: string) {
    const masked = blank(blank(source, codeRanges(source)), mathRanges(source));
    const comments: { text: string; at: number }[] = [];
    let text = "";
    let cursor = 0;
    for (const match of masked.matchAll(/%%([\s\S]*?)%%(?!%)/g)) {
        const end = match.index + match[0].length;
        const before = /(?:^|\n)([ \t]*)$/.exec(masked.slice(0, match.index));
        const after = /^[ \t]*(?:\r?\n|$)/.exec(masked.slice(end));
        // Inside of a sentence, it is only a comment.
        if (!before || !after) continue;
        text += source.slice(cursor, match.index - before[1].length);
        comments.push({
            text: source.slice(match.index + 2, end - 2),
            at: text.length,
        });
        cursor = end + after[0].length;
    }
    return { text: text + source.slice(cursor), comments };
}

function cut(text: string, separator: string, base: number) {
    const parts: Part[] = [];
    let cursor = 0;
    let lead = "";
    if (separator) {
        for (const match of text.matchAll(new RegExp(separator, "gmi"))) {
            if (match[0] === "") continue;
            parts.push({
                text: text.slice(cursor, match.index),
                offset: base + cursor,
                lead,
            });
            cursor = match.index + match[0].length;
            lead = match[0];
        }
    }
    parts.push({ text: text.slice(cursor), offset: base + cursor, lead });
    return parts;
}

/** Rules from templates must not be read as slide breaks. */
export function neutralizeSeparators(
    text: string,
    { separator, verticalSeparator }: Separators,
): string {
    const masked = blank(text, fenceRanges(text));
    let result = "";
    let cursor = 0;
    const pattern = [separator, verticalSeparator].filter(Boolean).join("|");
    if (!pattern) return text;
    for (const match of masked.matchAll(new RegExp(pattern, "gmi"))) {
        if (match[0] === "") continue;
        result += `${text.slice(cursor, match.index)}\n\n***\n\n`;
        cursor = match.index + match[0].length;
    }
    return result + text.slice(cursor);
}
