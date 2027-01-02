/** Names of a kind of callout, its number in the stylesheet, and its icon. */
const KINDS: [names: string, color: number, icon: string][] = [
    ["abstract summary tldr", 1, "clipboard-list"],
    ["info", 1, "info-circle"],
    ["todo", 2, "check-circle"],
    ["tip hint important", 2, "fire-alt"],
    ["success check done", 3, "check"],
    ["question help faq", 4, "question-circle"],
    ["warning caution attention", 5, "exclamation-triangle"],
    ["failure fail missing", 6, "times"],
    ["danger error", 7, "bolt"],
    ["bug", 7, "bug"],
    ["example", 8, "list"],
    ["quote cite", 9, "quote-left"],
];

const MARKER = /^\[!([^\]\n]+)\][+-]?[^\S\n]*([^\n]*)(?:\n|$)/;

export interface Callout {
    type: string;
    /** Markdown. The name of the type when the author gives none. */
    title: string;
    className: string;
    icon: string;
    /** What the first paragraph goes on with. */
    rest: string;
}

/** `[!type] Title` at the start of a quote. */
export function readCallout(paragraph: string): Callout | null {
    const match = MARKER.exec(paragraph);
    if (!match) return null;
    const type = match[1];
    const name = type.toLowerCase();
    const [, color, icon] = KINDS.find(([names]) =>
        names.split(" ").includes(name),
    ) ?? ["", "-default", "pencil-alt"];
    return {
        type,
        title: match[2] || name.charAt(0).toUpperCase() + name.slice(1),
        className: `callout callout-color${color}`,
        icon: `<i class="fas fa-${icon}"></i>`,
        rest: paragraph.slice(match[0].length),
    };
}
