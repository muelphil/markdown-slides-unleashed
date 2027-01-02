import { blank, codeRanges } from "../syntax/ranges";
import type { Report } from "../types";
import type { Library } from "./library";

const EMBED = /!\[\[([^\]|#]*)(#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
const OTHER_MEDIA =
    /\.(?!md$)[a-z0-9]{2,8}$|^(?:https?|file|app|data|icon):|\.excalidraw/i;

/** A line of a file, counted from 0. */
export interface Origin {
    path: string;
    line: number;
}

export interface Expanded {
    text: string;
    /** Line in the deck for each line of `text`. */
    lines: number[];
    /** Where each line of `text` was written. */
    origins: Origin[];
}

/** Replace `![[Note]]` and `![[Note#Section]]` with the note's text. */
export function expandIncludes(
    markdown: string,
    from: string,
    library: Library,
    report: Report,
    stack: string[] = [from],
    firstLine = 0,
): Expanded {
    const masked = blank(markdown, codeRanges(markdown));
    const result: Expanded = {
        text: "",
        lines: [0],
        origins: [{ path: from, line: firstLine }],
    };
    let cursor = 0;
    let line = 0;
    const append = (text: string) => {
        result.text += text;
        for (let i = countLines(text); i > 0; i--) {
            line++;
            result.lines.push(line);
            result.origins.push({ path: from, line: firstLine + line });
        }
    };
    /** Included text stays on the line of the deck that includes it. */
    const insert = ({ text, origins }: Expanded) => {
        const startsLine = /(^|\n)$/.test(result.text);
        if (startsLine) result.origins.pop();
        result.text += text;
        result.origins.push(...origins.slice(startsLine ? 0 : 1));
        for (let i = 1; i < origins.length; i++) result.lines.push(line);
    };
    for (const match of masked.matchAll(EMBED)) {
        const [raw, link, subpath = ""] = match;
        if (OTHER_MEDIA.test(link.trim())) continue;
        const included = include(link.trim(), subpath);
        if (included === null) continue;
        append(markdown.slice(cursor, match.index));
        insert(included);
        cursor = match.index + raw.length;
    }
    append(markdown.slice(cursor));
    return result;

    function include(link: string, subpath: string): Expanded | null {
        const path = link === "" ? from : library.resolve(link, from);
        if (!path) {
            report(`Note "${link}" was not found`, "error", from);
            return null;
        }
        if (!path.endsWith(".md")) return null;
        const key = path + subpath;
        if (stack.includes(key)) {
            report(`"${key}" includes itself`, "error", from);
            return { text: "", lines: [0], origins: [{ path, line: 0 }] };
        }
        const text = library.section(path, subpath);
        if (text === null) {
            report(`"${path}" has no section "${subpath}"`, "error", from);
            return null;
        }
        const part = text.trim();
        return expandIncludes(
            part,
            path,
            library,
            report,
            [...stack, key],
            library.lineOf(path, part),
        );
    }
}

const countLines = (text: string) => text.split("\n").length - 1;
