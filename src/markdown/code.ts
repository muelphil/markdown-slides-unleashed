import { Buffer } from "node:buffer";
import { fenceRanges } from "../core/syntax/ranges";

// A code block travels to the browser as one word, because Markdown and the
// steps of the engine would all find something to change in it. The browser
// part reads `FENCEDCODE<language>:<1 if closed>:<Base64>ECODDECNEF`.

const WORD = /FENCEDCODE([^:\s]*):([01]):([A-Za-z0-9+/]*)ECODDECNEF/g;
const OPENING = /^([ \t]*)((`{3,}|~{3,})[ \t]*([^\s{]*)[\s\S]*)$/;

/** Each code block becomes one word. The ones in quotes stay. */
export function protectCode(markdown: string): string {
    return replaceBlocks(markdown, (block) => {
        const [, indent, code, fence, language] = OPENING.exec(block) ?? [];
        if (!code) return block;
        const isClosed = code.length > fence.length && isEnd(code, fence);
        const encoded = Buffer.from(code).toString("base64").replace(/=+$/, "");
        return `${indent}FENCEDCODE${language}:${isClosed ? 1 : 0}:${encoded}ECODDECNEF`;
    });
}

/** The opposite of `protectCode`. */
export function restoreCode(text: string): string {
    if (!text.includes("FENCEDCODE")) return text;
    return text.replace(WORD, (_word, _language, _closed, encoded: string) =>
        decode(encoded),
    );
}

/** Replace protected blocks of one language. Null keeps a block. */
export function replaceCode(
    text: string,
    language: string,
    replace: (source: string) => string | null,
): string {
    if (!text.includes(`FENCEDCODE${language}:`)) return text;
    return text.replace(
        WORD,
        (word, name: string, isClosed: string, encoded: string) => {
            if (name !== language || isClosed === "0") return word;
            const lines = decode(encoded).split(/\r?\n/);
            return replace(lines.slice(1, -1).join("\n")) ?? word;
        },
    );
}

function replaceBlocks(
    text: string,
    replace: (block: string) => string,
): string {
    let result = "";
    let cursor = 0;
    for (const { start, end } of fenceRanges(text)) {
        result += text.slice(cursor, start) + replace(text.slice(start, end));
        cursor = end;
    }
    return result + text.slice(cursor);
}

function isEnd(code: string, fence: string): boolean {
    const last = code.slice(code.lastIndexOf("\n") + 1).trim();
    return last.length >= fence.length && last.startsWith(fence);
}

function decode(encoded: string): string {
    return Buffer.from(encoded, "base64").toString("utf-8");
}
