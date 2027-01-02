import { blank, codeRanges } from "../syntax/ranges";
import { type ResourceHost, toText } from "../types";
import { COLOR_FILTERS } from "./colors";
import { compare, type Filters, truthy } from "./evaluate";
import type { Print } from "./print";

/** Wikilinks and Markdown links reduced to what a reader sees. */
export function linkText(value: string): string {
    return value
        .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
        .replace(/!?\[\[([^\]]*)\]\]/g, (_, target: string) =>
            fileName(target.split("#")[0] || target),
        )
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
}

/** Without all matches, also those that only appear once others are gone. */
export function without(text: string, pattern: RegExp): string {
    let left = text;
    let before: string;
    do {
        before = left;
        left = left.replace(pattern, "");
    } while (left !== before);
    return left;
}

function withoutHeadings(text: string, heading: string): string {
    const level = Number(heading.replace(/^h/i, ""));
    const marks = [
        ...blank(text, codeRanges(text)).matchAll(/^ {0,3}(#{1,6})[ \t].*$/gm),
    ];
    return marks
        .filter(([, { length }]) => length === level)
        .reduceRight(
            (left, { index, 0: line }) =>
                left.slice(0, index) + left.slice(index + line.length),
            text,
        );
}

export const withoutTags = (html: string): string => without(html, /<[^>]*>/g);

export function fileName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}

const list = (value: unknown): unknown[] =>
    Array.isArray(value)
        ? value
        : value === null || value === undefined || value === ""
          ? []
          : [value];

const property = (item: unknown, key: unknown): unknown =>
    typeof item === "object" &&
    item !== null &&
    Object.hasOwn(item, toText(key))
        ? (item as Record<string, unknown>)[toText(key)]
        : undefined;

export function createFilters(host: ResourceHost, print: Print): Filters {
    return {
        ...COLOR_FILTERS,
        default: (value, fallback) =>
            truthy(value) || value === 0 || value === false ? value : fallback,
        upper: (value) => toText(value).toUpperCase(),
        lower: (value) => toText(value).toLowerCase(),
        capitalize: (value) => {
            const text = toText(value);
            return text.charAt(0).toUpperCase() + text.slice(1);
        },
        /** Text without its headings, to see if a slide has more than a title. */
        body: (value) =>
            without(toText(value), /<!--[\s\S]*?-->/g)
                .replace(/^ {0,3}#{1,3}[ \t].*$/gm, "")
                .trim(),
        /** `hide("h2")`: without these headings, unless there is nothing else. */
        hide: (value, heading) => {
            const text = toText(value);
            const left = withoutHeadings(text, toText(heading));
            const isEmpty = !without(left, /<!--[\s\S]*?-->/g).trim();
            return isEmpty ? text : left;
        },
        /** Safe between the quotes of an HTML attribute. */
        attribute: (value) =>
            withoutTags(linkText(toText(value)))
                .replace(/\s+/g, " ")
                .replace(/"/g, "&quot;")
                .replace(/</g, "&lt;"),
        trim: (value) => toText(value).trim(),
        replace: (value, from, to) =>
            toText(value).replaceAll(toText(from), toText(to)),
        truncate: (value, length, end = "…") => {
            const text = toText(value);
            return text.length > Number(length)
                ? text.slice(0, Number(length)).trimEnd() + toText(end)
                : text;
        },
        split: (value, separator) => toText(value).split(toText(separator)),
        join: (value, separator = ", ") =>
            list(value).map(print).join(toText(separator)),
        /** Without empty items: `[a, b] | present | join(", ")`. */
        present: (value) => list(value).filter(truthy),
        /** `unique("title")` keeps the first item with each title. */
        unique: (value, key) => {
            const seen = new Set<string>();
            return list(value).filter((item) => {
                const id = toText(
                    key === undefined ? item : property(item, key),
                );
                return !seen.has(id) && seen.add(id);
            });
        },
        first: (value) => list(value)[0],
        last: (value) => list(value).at(-1),
        length: (value) =>
            typeof value === "string" ? value.length : list(value).length,
        slice: (value, start, end) => {
            const to = end === undefined ? undefined : Number(end);
            return typeof value === "string"
                ? value.slice(Number(start), to)
                : list(value).slice(Number(start), to);
        },
        reverse: (value) => [...list(value)].reverse(),
        sort: (value, key) =>
            [...list(value)].sort((a, b) =>
                key === undefined
                    ? compare(a, b)
                    : compare(property(a, key), property(b, key)),
            ),
        map: (value, key) => list(value).map((item) => property(item, key)),
        where: (value, key, expected) =>
            list(value).filter((item) =>
                expected === undefined
                    ? truthy(property(item, key))
                    : toText(property(item, key)) === toText(expected),
            ),
        round: (value, digits = 0) =>
            Number(Number(value).toFixed(Number(digits))),
        percent: (value, total = 1) =>
            `${Math.round((Number(value) / Number(total)) * 100)}%`,
        json: (value) => JSON.stringify(value ?? null),
        /** Moment tokens, like Obsidian's own templates. */
        "obs.format": (value, format) =>
            (format === undefined
                ? null
                : host.formatDate(value, toText(format))) ?? print(value),
        /** `[[Note|Label]]` → `Label`. */
        "obs.text": (value) =>
            Array.isArray(value)
                ? value.map((item) => linkText(toText(item)))
                : linkText(toText(value)),
    };
}
