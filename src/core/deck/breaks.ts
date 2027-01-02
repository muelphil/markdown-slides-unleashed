import { without } from "../expression/filters";
import { blank, codeRanges, type Range } from "../syntax/ranges";
import { type CommandToken, tokenize } from "../syntax/tokens";
import { findHeadings } from "./headings";

const HEADING = /^ {0,3}(#{1,3})[ \t]+\S/gm;
const CONTAINER =
    /^[ \t]*(?<colons>:::)(?<label>[^\n]*)$|<(?<closes>\/?)(?<tag>[a-z][\w-]*)\b[^<>]*>/gim;
/** Commands for the whole slide. Above a heading, they belong to it. */
const SETTINGS = new Set(["slide", "set", "mermaid"]);
const IS_END = /^\/|^end|end$/;

/**
 * Where a slide with several headings starts new ones: at each H2, which gets
 * a slide of its own, and at each H3 that comes after another heading.
 * @param cover The slide is a title slide, so that even its first H3 is too much.
 */
export function headingBreaks(source: string, cover = false): number[] {
    const commands = tokenize(source, {
        isCommand: (name) => !IS_END.test(name),
        tags: true,
    }).filter((token) => token.type === "command");
    const text = blank(source, codeRanges(source)).replace(
        /<!--[\s\S]*?-->|%%[\s\S]*?%%/g,
        (comment) => comment.replace(/[^\r\n]/g, " "),
    );
    const containers = [...pairs(commands), ...pairs(tagsIn(text))];
    const breaks: number[] = [];
    /** Level of the last heading on the slide, 1 for a title slide. */
    let last = cover ? 1 : 0;
    for (const { index, 1: marks } of text.matchAll(HEADING)) {
        if (containers.some((r) => r.start < index && index < r.end)) continue;
        const level = marks.length;
        const start = withSettings(source, index, commands);
        const isFull =
            level === 1
                ? last > 1
                : last > 0 || (level === 2 && hasText(source.slice(0, start)));
        if (isFull) breaks.push(start);
        last = level;
    }
    return breaks;
}

/** The slide introduces a section. */
export function isSection(source: string): boolean {
    return findHeadings(source)[0]?.level === 2;
}

function hasText(source: string): boolean {
    return without(source, /<!--[\s\S]*?-->/g).trim() !== "";
}

/** Whether the first slide is only the title, before any other heading. */
export function isCover(source: string, hasTitle: boolean): boolean {
    const text = blank(source, codeRanges(source));
    const start = text.slice(0, /^ {0,3}#{2,3}[ \t]+\S/m.exec(text)?.index);
    if (/<!--\s*\.?slide\b[^>]*\btemplate\s*=/.test(start)) return false;
    return hasTitle || hasText(start);
}

/** The commands on the lines above a heading go with it. */
function withSettings(
    source: string,
    heading: number,
    commands: CommandToken[],
): number {
    let start = heading;
    for (const command of commands.toReversed()) {
        if (command.end > start) continue;
        const isNext = source.slice(command.end, start).trim() === "";
        if (!isNext || !command.alone || !SETTINGS.has(command.name)) break;
        start = command.start;
    }
    return start;
}

interface Mark extends Range {
    name: string;
    closes: boolean;
}

function tagsIn(text: string): Mark[] {
    return [...text.matchAll(CONTAINER)].map((match) => {
        const { colons, label = "", closes, tag = "" } = match.groups ?? {};
        return {
            start: match.index,
            end: match.index + match[0].length,
            name: colons ?? tag.toLowerCase(),
            closes: colons ? label.trim() === "" : closes === "/",
        };
    });
}

/** From each mark to the one that closes it. Others have no content. */
function pairs(marks: Mark[]): Range[] {
    const open: Mark[] = [];
    const ranges: Range[] = [];
    for (const mark of marks) {
        if (!mark.closes) {
            open.push(mark);
            continue;
        }
        const at = open.findLastIndex(({ name }) => name === mark.name);
        if (at < 0) continue;
        ranges.push({ start: open[at].start, end: mark.end });
        open.length = at;
    }
    return ranges;
}
