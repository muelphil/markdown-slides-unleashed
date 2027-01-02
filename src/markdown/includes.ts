import { replaceOutsideCode } from "../core/syntax/replace";
import { mediaType } from "./mediaTypes";
import type { MarkdownHost } from "./types";

/** `![[Note#Heading]]` and `![](note.md#Heading)`. */
const INCLUDE =
    /!(?:\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|[^\]]*)?\]\]|\[[^\]]*\]\(([^()\s]+\.md)(?:#([^()\s]+))?\))/dg;

/**
 * Notes in place of their links. The compiler knows the first form, but not
 * the second one, and not what is in templates of the vault.
 */
export function includeNotes(
    markdown: string,
    host: MarkdownHost,
    parents: string[] = [],
): string {
    if (!markdown.includes("![")) return markdown;
    return replaceOutsideCode(
        markdown,
        INCLUDE,
        ([, wiki, wikiHeading, plain, plainHeading]) => {
            const link = wiki ?? decodeURI(plain ?? "");
            if (mediaType(link) || /^\w+:|\.excalidraw/.test(link)) return null;
            const file = link.endsWith(".md") ? link : `${link}.md`;
            const heading = wikiHeading ?? plainHeading;
            const name = `${file}#${heading ?? ""}`;
            if (parents.includes(name)) return null;
            const text = host.parseFile(
                file,
                heading ? decodeURI(heading) : null,
            );
            if (text === null) return null;
            const included = includeNotes(text, host, [...parents, name]);
            return `\n<!-- begin::[${file}] -->\n${included.trimEnd()}\n<!-- end::[${file}] -->\n`;
        },
    );
}
