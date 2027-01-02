import { attribute, attributeText, parseAttributes, take } from "../attributes";
import { mediaAddress, withoutPart } from "../links";
import { mediaType } from "../mediaTypes";
import type { SlideContext } from "../types";
import { ANNOTATION, type Vault } from "../vault";

const WIKI = String.raw`\[\[([^\]|\\]+)(?:\\?\|([^\]]*))?\]\]`;
/** `![Text](address "Title")`. The address can have brackets of its own. */
const PLAIN = String.raw`\[([^\]]*)\]\((?:<([^>]+)>|((?:[^()\s]|\([^()\s]*\)|[ \t](?![ \t]*["')]))+))(?:[ \t]+"[^"]*")?[ \t]*\)`;
const MEDIA = new RegExp(
    `!(?:${WIKI}|${PLAIN})(?:[ \\t]*(${ANNOTATION}))?([ \\t]*)`,
    "g",
);
const SIZE = /^(\d+)(?:x(\d*))?$/;
const ICON = /^fa[a-z]* fa-/;
const WEB = /^(?!file:)[a-z][\w+.-]*:\/\//i;
const DRAWING = /\.excalidraw(?:\.\w+)?$/i;
/** HTML in these lines would be code. */
const INDENTED = /^(?: {4}| {0,3}\t)\s*$/;

/** Pictures, video and sound become HTML, which can have a size. */
export function renderMedia(
    text: string,
    context: SlideContext,
    vault: Vault,
): string {
    if (!text.includes("![")) return text;
    return text.replace(MEDIA, (source: string, ...groups) => {
        const [wiki, wikiLabel, plainLabel, quoted, plain, mark, space] =
            groups as (string | undefined)[];
        const index = groups.at(-2) as number;
        const link = (wiki ?? quoted ?? plain ?? "").trim();
        const label = wikiLabel ?? plainLabel ?? "";
        const before = text.slice(text.lastIndexOf("\n", index) + 1, index);
        const isIcon = ICON.test(link);
        const address =
            WEB.test(link) || isIcon ? link : mediaAddress(link, context);
        const type = isIcon ? "icon" : typeOf(link, address);
        if (!type) return source;
        if (before.endsWith("[") || INDENTED.test(before)) {
            const markdown = `![${label}](${address.replaceAll(" ", "%20")})`;
            return [markdown, mark && ` ${mark}`, space].join("");
        }
        const html = render(type, address, label, vault.annotation(mark));
        // What follows is a paragraph of its own, except in a table.
        return /^\s*\|/.test(before) ? html + space : `${html}\n`;
    });
}

/** `fas fa-star`, as Font Awesome calls its icons. */
export function renderIcon(name: string, attributes = parseAttributes("")) {
    attributes.classes.unshift(...name.split(" "));
    return `<i ${attributeText(attributes)} ></i>`;
}

/** Empty for what is no media, such as a note that is missing. */
function typeOf(link: string, address: string): string {
    // The exported picture of a drawing is next to it.
    if (DRAWING.test(withoutPart(link))) return mediaType(withoutPart(address));
    if (!WEB.test(link)) {
        return mediaType(link) || mediaType(withoutPart(link));
    }
    return mediaType(link.replace(/[?#].*$/, "")) || "image";
}

function render(
    type: string,
    address: string,
    label: string,
    attributes = parseAttributes(""),
): string {
    if (type === "icon") return renderIcon(address, attributes);
    const { styles, others } = attributes;
    const hasControls = take(others, "controls") !== "false";
    const isImage = type.startsWith("image");
    if (hasControls && !isImage) others.set("controls", "");
    const src = attribute("src", address);
    if (type.startsWith("audio")) {
        return `<audio ${attributeText(attributes)}><source ${src} type="${type}" /></audio>`;
    }
    const { text, sizes } = readLabel(label);
    styles.push(...sizes);
    if (!styles.some((style) => style.startsWith("object-fit:"))) {
        styles.push(`object-fit: var(--se-fit, ${fitOf(type, styles)})`);
    }
    const alt = attribute("alt", text);
    return isImage
        ? `<img ${src} ${alt} ${attributeText(attributes)}>`
        : `<video ${attributeText(attributes)}><source ${src} ${alt} type="${type}" /></video>`;
}

/** `Text|300x100`, in which both are optional. */
function readLabel(label: string): { text: string; sizes: string[] } {
    const parts = label.split("|").map((part) => part.trim());
    const size = parts.find((part) => SIZE.test(part)) ?? "";
    const [, width, height] = SIZE.exec(size) ?? [];
    return {
        text: parts.filter((part) => part !== size).join(" "),
        sizes: [
            ...(width ? [`width: ${width}px`] : []),
            ...(height ? [`height: ${height}px`] : []),
        ],
    };
}

/** Themes can change it with `--se-fit`. */
function fitOf(type: string, styles: string[]): string {
    if (type === "image/svg+xml") return "contain";
    const hasSize = styles.some((style) => /^(width|height):/.test(style));
    return hasSize ? "cover" : "scale-down";
}
