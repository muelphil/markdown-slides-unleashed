import type { Vault } from "../vault";

/** `$$…$$` and `$…$`, but not `$5 and $6`. */
const MATH =
    /(?<!\\)\$\$((?:\\[\s\S]|[^\\])+?)\$\$|(?<![\\$])\$(?![\s$])((?:\\.|[^\\$\n]|\n(?![ \t]*\r?\n))+?)(?<!\s)\$(?![\d$])/g;
const SPECIAL = /\\verb(?![a-z])|[\\_*~]|<(?=[a-z/!])/gi;
const ESCAPED: Record<string, string> = {
    "\\": "\\\\",
    _: "\\_",
    "*": "&#42;",
    "~": "&#126;",
    "<": "&lt;",
};

/** Escape what Markdown would change in formulas, and put them aside. */
export function keepMath(text: string, vault: Vault): string {
    if (!text.includes("$")) return text;
    return text.replace(MATH, (_, block?: string, inline?: string) => {
        if (inline !== undefined)
            return vault.keep(`$${escapeFormula(inline)}$`);
        // A paragraph would end at an empty line.
        const line = (block ?? "").replace(/\s*\r?\n\s*/g, " ");
        return vault.keep(`$$${escapeFormula(line)}$$`);
    });
}

function escapeFormula(formula: string): string {
    return formula.replace(SPECIAL, (text) => ESCAPED[text] ?? text);
}
