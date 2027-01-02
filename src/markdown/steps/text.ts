import { findEmoji } from "../emojis";
import { replacePairs } from "../pairs";
import type { SlideContext } from "../types";
import { ANNOTATION } from "../vault";
import { renderIcon } from "./media";

const VOID =
    /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
const SELF_CLOSING =
    /<([a-z][\w-]*)((?:\s(?:"[^"]*"|'[^']*'|[^"'<>])*?)?)\/>/gi;
const SHORTCODE = /:([\w+-]+):[ \t]*/g;
const ICON = /^(fa[a-z]*)_(.+)$/;
const COMMENT = /%%[\s\S]*?%%(?!%)/g;
const MARK = /==(?=[^\s=])((?:(?!==|\n[ \t]*\r?\n)[\s\S])+)==/g;
const LINK = /(?<!!)\[\[([^\]|\\]+)(?:\\?\|([^\]]*))?\]\]/g;
const BLOCK_ID = /(?:^|[ \t]+)\^[\w-]+[ \t]*$/gm;
/** Empty lines after the first one belong to it. */
const BLOCK = new RegExp(
    `^[ \\t]*:::[ \\t]*(?:([\\w-]+)[ \\t]*(${ANNOTATION})?[ \\t]*$(?:\\r?\\n(?=[ \\t]*$))*|$)`,
    "gm",
);

/** Browsers ignore the slash of `<split/>`, and never close it. */
export function closeTags(text: string): string {
    if (!text.includes("/>")) return text;
    return text.replace(
        SELF_CLOSING,
        (match, name: string, attributes: string) =>
            VOID.test(name)
                ? match
                : `<${name}${attributes.trimEnd()}></${name}>`,
    );
}

/** `:smile:` and `:fas_star:`. Other words stay, such as the time 12:30:45. */
export function renderEmojis(text: string): string {
    if (!text.includes(":")) return text;
    return text.replace(SHORTCODE, (match, name: string) => {
        const [, family, icon] = ICON.exec(name) ?? [];
        if (family) {
            return `${renderIcon(`${family} fa-${icon.replaceAll("_", "-")}`)}\n`;
        }
        const emoji = findEmoji(name);
        return emoji ? emoji + match.slice(name.length + 2) : match;
    });
}

/** `==text==`. `%%text%%` is only for the author. */
export function renderMarks(text: string): string {
    return text.replace(COMMENT, "").replace(MARK, "<mark>$1</mark>");
}

/** `[[Note|text]]` is the text, or a link to the note in Obsidian. */
export function renderLinks(
    text: string,
    { host, options }: SlideContext,
): string {
    if (!text.includes("[[")) return text;
    return text.replace(LINK, (_, target: string, alias?: string) => {
        const title = alias ?? target;
        if (!options.enableLinks) return title;
        const vault = encodeURIComponent(host.vaultName);
        return `[${title}](obsidian://open?vault=${vault}&file=${encodeURI(target)})`;
    });
}

/** ` ^id` at the end of a line names it for links. */
export function removeBlockIds(text: string): string {
    return text.includes("^") ? text.replace(BLOCK_ID, "") : text;
}

/** `::: block` up to `:::` is a box with this class. */
export function renderBlocks(text: string): string {
    if (!text.includes(":::")) return text;
    return replacePairs(text, BLOCK, ([, name, annotation]) => [
        `<div class="${name}">\n${annotation ? `\n${annotation}\n` : ""}`,
        "</div>\n\n",
    ]);
}
