import revealMarkdown, {
    type Options,
    type Token,
} from "reveal.js/plugin/markdown/markdown";
import { readCallout } from "./callouts";
import { restoreCode } from "./code";

// The one that reveal.js brings, so that Markdown means the same as in its docs.
const { marked } = revealMarkdown();

/** Bold text, code and links in a line. */
export function renderInline(markdown: string): string {
    return marked.parseInline(markdown);
}

/**
 * A slide of the engine as HTML. Comments with attributes stay, because the
 * browser knows better which element is above them.
 */
export function toHtml(markdown: string, options: Options = {}): string {
    // Without its own options, it would not give headings an id.
    const all = { ...marked.defaults, ...options };
    const tokens = marked.lexer(restoreCode(markdown), all);
    convertAll(tokens, all);
    return marked.parser(tokens, all);
}

/** Callouts and code as HTML, also within lists and quotes. */
function convert(token: Token, options: Options): Token {
    if (token.type === "code") return html(renderCode(token));
    if (token.type === "list") {
        for (const item of token.items) convertAll(item.tokens, options);
    }
    if (token.type !== "blockquote") return token;
    convertAll(token.tokens, options);
    return renderCallout(token.tokens, options) ?? token;
}

function convertAll(tokens: Token[], options: Options): void {
    tokens.forEach((token, index) => {
        tokens[index] = convert(token, options);
    });
}

function html(text: string): Token {
    return { type: "html", raw: text, text, pre: false };
}

/** `js [25: 1,4-8]` is the language, the first number, and lines to mark. */
const INFO = /^\s*([^\s[{]*)[^[]*(?:\[\s*(?:(\d*)\s*:)?\s*([\d\s,|-]*)\])?/;

function renderCode({
    text,
    lang = "",
}: Extract<Token, { type: "code" }>): string {
    const [, language, first, lines] = INFO.exec(lang) ?? [];
    const code = escapeText(text);
    if (language === "mermaid") {
        return `<div class="mermaid">\n${code}\n</div>\n`;
    }
    const attributes = [
        lines === undefined ? "" : ` data-line-numbers="${lines.trim()}"`,
        first ? ` data-ln-start-from="${first}"` : "",
        ` class="${escapeText(language ?? "")}"`,
    ];
    return `<pre><code${attributes.join("")}>${code}\n</code></pre>\n`;
}

/** A quote that starts with `[!type]`, or null for a plain one. */
function renderCallout(
    [first, ...others]: Token[],
    options: Options,
): Token | null {
    const callout = first?.type === "paragraph" && readCallout(first.text);
    if (!callout) return null;
    const { type, title, className, icon, rest } = callout;
    const content = [
        rest.trim() ? marked.parse(rest, options) : "",
        marked.parser(others, options),
    ].join("");
    return html(
        `<div class="${className}" data-type="${escapeText(type)}">
<div class="callout-title"><div class="callout-icon">${icon}</div><div class="callout-title-inner">${renderInline(title)}</div></div>
${content && `<div class="callout-content">${content}</div>\n`}</div>\n`,
    );
}

function escapeText(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}
