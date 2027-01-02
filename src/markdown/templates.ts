import { neutralizeSeparators, notesPattern } from "../core/deck/split";
import { isDict, toText } from "../core/types";
import { takeSlideSettings } from "./annotations";
import { type Attributes, mergeAttributes, take } from "./attributes";
import { protectCode } from "./code";
import { includeNotes } from "./includes";
import { HEADINGS, NUMBERS } from "./numbers";
import type { MarkdownHost, MarkdownOptions } from "./types";

/** Templates in templates, and values in values. */
const MAX_DEPTH = 10;
const VALUE = /<%(\??)\s*([^%]*?)\s*%>/g;
const WIKILINK = /^\[\[(.+?)\]\]$/;
/** `::: footer` up to `:::`. Blocks inside of it have an end of their own. */
const MARK = /^[ \t]*:::[ \t]*(?:([\w-]+)(.*)|)$/gm;

export interface FilledSlide {
    text: string;
    settings: Attributes;
}

/**
 * Put a slide into its template, as in `<!-- slide template="[[Name]]" -->`.
 * These are notes of the vault. Themes have templates that the compiler fills.
 */
export function fillTemplate(
    slide: string,
    options: MarkdownOptions,
    host: MarkdownHost,
): FilledSlide {
    let { text, settings } = takeSlideSettings(slide);
    let name = settings.others.has("template")
        ? take(settings.others, "template")
        : text.trim() && (options.defaultTemplate ?? "");
    if (!name && !text.includes("<%")) return { text, settings };

    const { body, marker, notes } = splitNotes(text, options);
    text = body;
    const values = new Map<string, string>();
    for (let depth = 0; name && depth < MAX_DEPTH; depth++) {
        const template = load(name, options, host);
        if (template === null) break;
        const content = takeBlocks(text, values);
        const outer = takeSlideSettings(template);
        name = take(outer.settings.others, "template");
        settings = mergeAttributes(outer.settings, settings);
        text = outer.text.replace(VALUE, (match, _, key: string) =>
            key === "content" ? content : match,
        );
    }
    const filled = fillValues(text, (key) => values.get(key) ?? options[key]);
    return {
        text: marker ? `${filled.trim()}\n\n${marker}${notes}` : filled.trim(),
        settings,
    };
}

/** Speaker notes are not part of the template. */
export function splitNotes(
    text: string,
    { notesSeparator }: MarkdownOptions,
): { body: string; marker: string; notes: string } {
    const pattern = new RegExp(notesPattern(notesSeparator || undefined), "im");
    const match = pattern.exec(text);
    if (!match) return { body: text, marker: "", notes: "" };
    const [marker] = match;
    return {
        body: text.slice(0, match.index),
        marker,
        notes: text.slice(match.index + marker.length),
    };
}

function load(
    name: string,
    options: MarkdownOptions,
    host: MarkdownHost,
): string | null {
    const link = WIKILINK.exec(name)?.[1];
    if (!link) return null;
    const file = link.endsWith(".md") ? link : `${link}.md`;
    const text = host.parseFile(file, null);
    if (text === null) {
        console.error(`The template ${name} was not found`);
        return null;
    }
    // A line in a template must not start a new slide.
    return neutralizeSeparators(
        protectCode(includeNotes(text, host, [`${file}#`])),
        options,
    );
}

/** Blocks with a name are values for the template, and not its content. */
function takeBlocks(text: string, values: Map<string, string>): string {
    let rest = "";
    let cursor = 0;
    const open: { name: string; start: number; from: number }[] = [];
    for (const match of text.matchAll(MARK)) {
        const end = match.index + match[0].length;
        const [, name, annotation] = match;
        if (name) {
            const start = end - annotation.length;
            open.push({ name, start, from: match.index });
            continue;
        }
        const block = open.pop();
        if (!block || open.length > 0 || block.name === "block") continue;
        const content = text.slice(block.start, match.index);
        values.set(block.name, `\n::: block${content}:::\n`);
        rest += text.slice(cursor, block.from);
        cursor = end;
    }
    return rest + text.slice(cursor);
}

/** What a slide gets later, and what nobody knows, stays. */
function fillValues(
    text: string,
    find: (key: string) => unknown,
    depth = 0,
): string {
    return text.replace(VALUE, (match, isOptional: string, key: string) => {
        const value = find(key);
        if (value !== undefined && value !== null && !isDict(value)) {
            const content = toText(value);
            return depth < MAX_DEPTH
                ? fillValues(content, find, depth + 1)
                : content;
        }
        const isLater = NUMBERS.has(key) || HEADINGS.has(key);
        return isOptional && !isLater ? "" : match;
    });
}
