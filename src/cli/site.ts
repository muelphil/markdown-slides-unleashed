import { copyFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { UsageError } from "./usage";

/** A page of the website, by its file in the folder of the website. */
export interface Page {
    file: string;
    title: string;
    subtitle?: string;
    /** For the order, such as `2026-03-01`. */
    date?: string;
    listed: boolean;
}

interface StartPage {
    title: string;
    showDate: (date: string) => string;
}

const START = "index.html";

/** One deck in a folder with others: `Talk.md` is `Talk.html`. */
export const pageOf = (deck: string) =>
    `${path.basename(deck, path.extname(deck))}.html`;

/** An address without a file name works on every web server. */
export const pageAt = (address: string) =>
    address ? `${address}/${START}` : START;

/** Decks become `<name>.html` in one folder, so names have to differ. */
export function assertDifferentNames(decks: string[]): void {
    const names = decks.map((deck) => path.basename(deck).toLowerCase());
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice) {
        throw new UsageError(
            `Two decks are called ${twice}. Name their folder instead, so that each gets an address of its own`,
        );
    }
}

/** The start page: the only deck, or a list of all, the newest first. */
export async function writeStartPage(
    out: string,
    pages: Page[],
    { title, showDate }: StartPage,
): Promise<void> {
    const start = path.join(out, START);
    if (pages.some(({ file }) => file === START)) return;
    // A page in a folder looks for its libraries further up.
    if (pages.length === 1 && !pages[0].file.includes("/")) {
        await copyFile(path.join(out, pages[0].file), start);
        return;
    }
    const links = pages
        .filter(({ listed }) => listed)
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
        .map(({ file, title, subtitle, date }) => {
            const address = file.endsWith(`/${START}`)
                ? file.slice(0, -START.length)
                : file;
            const href = address.split("/").map(encodeURIComponent).join("/");
            const day =
                date &&
                `<time datetime="${date}">${escapeHtml(showDate(date))}</time>`;
            const more = subtitle && `<small>${escapeHtml(subtitle)}</small>`;
            return `<li><a href="${href}"><b>${escapeHtml(title)}</b>${day ?? ""}${more || ""}</a></li>`;
        });
    await writeFile(
        start,
        list
            .replaceAll("TITLE", () => escapeHtml(title))
            .replace("LINKS", () => links.join("\n")),
    );
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/"/g, "&quot;");
}

const list = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TITLE</title>
<style>
:root { color-scheme: light dark; }
body { max-width: 44rem; margin: 10vh auto; padding: 0 1.5rem; font: 18px/1.5 system-ui, sans-serif; }
h1 { margin: 0 0 1.5rem; }
ul { margin: 0 -1rem; padding: 0; list-style: none; }
li { border-top: 1px solid #8883; }
a { display: grid; grid-template-columns: 1fr auto; gap: 0 1.5rem; align-items: baseline; padding: 0.9rem 1rem; color: inherit; text-decoration: none; }
a:is(:hover, :focus-visible) { background: #8882; }
b { font-weight: 600; }
time, small { font-size: 0.85rem; opacity: 0.7; }
time { font-variant-numeric: tabular-nums; }
small { grid-column: 1 / -1; }
</style>
</head>
<body>
<h1>TITLE</h1>
<ul>
LINKS
</ul>
</body>
</html>
`;
