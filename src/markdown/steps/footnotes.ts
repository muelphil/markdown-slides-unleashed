const DEFINITION =
    /^[ \t]*\[\^([^\]\s]+)\]:[ \t]*(.*(?:\r?\n(?: {2,}|\t)[ \t]*(?!\[\^)\S.*)*)/gm;
const MARKER = /[ \t]*\[\^([^\]\s]+)\]/g;

/**
 * `[^1]` and `[^1]: Text`. The compiler already did this for the note of the
 * deck, so these are from templates and from notes that are included here.
 */
export function renderFootnotes(text: string): string {
    if (!text.includes("[^")) return text;
    const notes = new Map<string, string>();
    const body = text.replace(DEFINITION, (_, id: string, note: string) => {
        notes.set(id, note.trim());
        return "";
    });
    const order: string[] = [];
    const marked = body.replace(MARKER, (match, id: string) => {
        if (!notes.has(id)) return match;
        if (!order.includes(id)) order.push(id);
        return `<sup id="fnref:${id}" role="doc-noteref">${order.indexOf(id) + 1}</sup>`;
    });
    if (order.length === 0) return marked;
    const items = order.map(
        (id) =>
            `<li id="fn:${id}" role="doc-endnote" class="footnote"><p>\n\n${notes.get(id) ?? ""}\n\n</p></li>`,
    );
    return `${marked}\n\n<div class="footnotes" role="doc-endnotes">\n<ol>\n${items.join("\n")}</ol>\n</div>`;
}
