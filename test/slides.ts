import { parse } from "yaml";
import { MarkdownEngine } from "../src/markdown/engine";
import { drawChart as draw } from "../src/markdown/steps/chart";
import type { MarkdownHost, MarkdownOptions } from "../src/markdown/types";

/** A vault with the notes and pictures of a test, and nothing else. */
export function vault(
    notes: Record<string, string> = {},
    files: Record<string, string> = {},
): MarkdownHost {
    return {
        vaultName: "test-vault",
        parseYaml: (text) => parse(text) as unknown,
        findMediaFile: (link) => files[link] ?? null,
        parseFile: (link) => notes[link] ?? null,
    };
}

export const engine = (host: MarkdownHost = vault()) =>
    new MarkdownEngine(host);

/** What a deck without settings of its own has. */
export const slideOptions = (own: Record<string, unknown> = {}) =>
    ({
        separator: "\r?\n---\r?\n",
        verticalSeparator: "\r?\n--\r?\n",
        enableLinks: false,
        width: 960,
        height: 700,
        ...own,
    }) as MarkdownOptions;

/** A chart from the YAML in its block, or null while something is missing. */
export const drawChart = (
    source: string,
    { chartColors }: { chartColors?: string[] } = {},
) => draw(source, (text) => parse(text) as unknown, chartColors);
