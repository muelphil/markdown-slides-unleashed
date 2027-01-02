import { renderInline } from "./html";

/** Values of a slide that depend on the slides before it. */
export const NUMBERS = new Set([
    "slideNumber",
    "slidesTotal",
    "slideNumberH",
    "slideNumberV",
    "slideNumberC",
    "slideNumberT",
]);
export const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

const HEADING = /^(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/gm;
const VALUE = /<%(\??)\s*(\w+)\s*%>/g;

export interface Position {
    /** Counted from 1. */
    horizontal: number;
    /** Counted from 1, or 0 for a slide with none below it. */
    vertical: number;
}

type Values = Record<string, string>;

/** Counts slides, and remembers the headings above each. */
export class SlideCounter {
    private count = 0;
    private readonly headings: string[] = ["", "", "", "", "", ""];

    constructor(
        private readonly total: number,
        private readonly format = "c",
    ) {}

    /** Call it for each slide, in order. */
    next(
        source: string,
        { horizontal, vertical }: Position,
    ): { text: string; styles: string[] } {
        this.count++;
        this.readHeadings(source);
        const [count, total] = [String(this.count), String(this.total)];
        const [h, v] = [String(horizontal), String(vertical)];
        const values: Values = {
            slideNumber: this.slideNumber(h, v, count, total),
            slidesTotal: total,
            slideNumberH: h,
            slideNumberV: v,
            slideNumberC: count,
            slideNumberT: total,
        };
        const styles = [
            `--slide-number: ${count}`,
            `--slides-total: ${total}`,
            `--slide-number-h: ${h}`,
            `--slide-number-v: ${v}`,
            `--slide-number-c: ${count}`,
            `--slide-number-t: ${total}`,
        ];
        for (const [index, heading] of this.headings.entries()) {
            values[`h${index + 1}`] = heading;
            styles.push(`--h${index + 1}: ${cssString(plainText(heading))}`);
        }
        return { text: fill(source, values), styles };
    }

    private readHeadings(source: string): void {
        for (const [, { length: level }, title] of source.matchAll(HEADING)) {
            this.headings[level - 1] = renderInline(title);
            this.headings.fill("", level);
        }
    }

    private slideNumber(h: string, v: string, c: string, t: string): string {
        const format =
            v === "0" ? this.format.replace(/[./]?v\b/, "") : this.format;
        const parts: Values = { c, t, h, v };
        return format.replace(/\b[cthv]\b/g, (part) => parts[part]);
    }
}

function fill(source: string, values: Values): string {
    if (!source.includes("<%")) return source;
    return source.replace(
        VALUE,
        (match, _, key: string) => values[key] ?? match,
    );
}

/**
 * One pass over the tags: every `<` is part of one and goes, so that decoding
 * cannot make new ones.
 */
function plainText(html: string): string {
    return decodeEntities(html).replace(/<[\s\S]*?(?:>|$)/g, "");
}

function decodeEntities(html: string): string {
    let text = html
        .replaceAll("&quot;", '"')
        .replace(/&#(\d+);/g, (_, code: string) =>
            String.fromCodePoint(Number(code)),
        )
        .replace(/&#x([a-f\d]+);/gi, (_, code: string) =>
            String.fromCodePoint(Number.parseInt(code, 16)),
        );
    for (let before = ""; before !== text; ) {
        before = text;
        text = text
            .replaceAll("&lt;", "<")
            .replaceAll("&gt;", ">")
            .replaceAll("&amp;", "&");
    }
    return text;
}

function cssString(text: string): string {
    const escaped = text
        .replace(/[\\']/g, "\\$&")
        .replace(/[\r\n]/g, "\\A ")
        .replaceAll(":", "\\3A ")
        .replaceAll(";", "\\3B ");
    return `'${escaped}'`;
}
