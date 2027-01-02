// Turns ```slides blocks into live decks with their source below.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const DOCS = fileURLToPath(new URL("..", import.meta.url));
const REPO = path.dirname(path.resolve(DOCS));
const CLI = path.join(REPO, "build/cli.js");
const CACHE = path.join(DOCS, ".vitepress/cache/vault");
const TOUR = "Feature Tour/Feature Tour.md";
const PORT = 3921;

/** A vault with the notes that the snippets refer to. */
function prepareVault() {
    if (!existsSync(CLI)) throw new Error("Build the plugin first: pnpm build");
    rmSync(CACHE, { recursive: true, force: true });
    mkdirSync(path.join(CACHE, "Snippets"), { recursive: true });
    cpSync(path.join(REPO, "examples"), CACHE, { recursive: true });
    cpSync(path.join(DOCS, "vault"), CACHE, { recursive: true });
}

/** Hidden slides do not count, nor do footnotes after the last `---`. */
function isSlide(lines) {
    const text = lines.filter((line) => line.trim());
    if (/^<!--slide\b.*\bskip=true/.test(text[0])) return false;
    return !text.length || !text.every((line) => /^\[\^[^\]]+\]:/.test(line));
}

/**
 * The first and last line of each slide by its position, such as `3/0`,
 * counted from 0. The properties of the deck belong to its first slide.
 */
function slideRanges(note) {
    const lines = note.trimEnd().split(/\r?\n/);
    const ranges = {};
    let [h, v, first, fence] = [-1, 0, 0, ""];
    let below = false;
    const add = (end) => {
        if (!isSlide(lines.slice(first, end))) return;
        [h, v] = below ? [h, v + 1] : [h + 1, 0];
        ranges[`${h}/${v}`] = [first, end - 1];
    };
    let line = lines[0] === "---" ? lines.indexOf("---", 1) + 1 : 0;
    for (; line < lines.length; line++) {
        const [, mark] = /^\s*(`{3,}|~{3,})/.exec(lines[line]) ?? [];
        if (!fence && /^---?\s*$/.test(lines[line])) {
            add(line);
            below = !lines[line].startsWith("---");
            first = line + 1;
        } else if (mark && !fence) fence = mark;
        else if (mark?.startsWith(fence) && lines[line].trim() === mark) fence = "";
    }
    add(lines.length);
    return ranges;
}

/** The text of each slide by its position, as highlighted HTML. */
function slideSources(note, highlight) {
    const lines = note.split(/\r?\n/);
    return Object.fromEntries(
        Object.entries(slideRanges(note)).map(([key, [first, last]]) => [
            key,
            // Keys are for the slides next to it.
            highlight(lines.slice(first, last + 1).join("\n").trim()).replace(' tabindex="0"', ""),
        ]),
    );
}

const cli = (...args) => [CLI, ...args, "--root", CACHE, "--config", path.join(CACHE, "settings.json")];

export function liveSlides({ base, dev }) {
    prepareVault();
    const decks = new Set();
    let highlight;
    if (dev) spawn(process.execPath, cli("serve", "--port", String(PORT)), { stdio: "inherit" });

    // Reveal takes settings from the address, so the snippets can stay short.
    const address = (name) =>
        `${dev ? `http://localhost:${PORT}/Snippets/${name}.md` : `${base}slides/${name}.html`}?controls=true&history=false`;

    return {
        markdown(md) {
            // Vue would read {{ values }} in the text.
            const { code_inline } = md.renderer.rules;
            md.renderer.rules.code_inline = (tokens, index, ...rest) => {
                tokens[index].attrSet("v-pre", "");
                return code_inline(tokens, index, ...rest);
            };
            const fence = md.renderer.rules.fence;
            // Commands are comments in Markdown, but not something to skip here.
            highlight = (text) =>
                md.options
                    .highlight(text, "markdown", "")
                    .replace(/<span style="[^"]*">(?=\s*&#x3C;!--)/g, '<span class="command">');
            md.renderer.rules.fence = (tokens, index, options, env, self) => {
                const token = tokens[index];
                const [language, ...title] = token.info.trim().split(" ");
                if (language !== "slides") return fence(tokens, index, options, env, self);
                const name = createHash("sha1").update(token.content).digest("hex").slice(0, 10);
                writeFileSync(path.join(CACHE, "Snippets", `${name}.md`), token.content);
                decks.add(`Snippets/${name}.md`);
                token.info = "markdown";
                const label = md.utils.escapeHtml(title.join(" ") || "Live slides");
                const slides = md.utils.escapeHtml(JSON.stringify(slideRanges(token.content)));
                return `<LiveSlides src="${md.utils.escapeHtml(address(name))}" title="${label}" :slides="${slides}">${fence(tokens, index, options, env, self)}</LiveSlides>`;
            };
        },
        /** Fails when a snippet has a problem, so the pages stay correct. */
        async build(out) {
            const run = async (...args) =>
                (await promisify(execFile)(process.execPath, cli(...args), { maxBuffer: 1e8 })).stdout;
            const exported = path.join(CACHE, "export");
            const [checked] = await Promise.all([
                run("check", ...decks, TOUR, "--json"),
                run("build", ...decks, "--shared", "--out", path.join(out, "slides")),
                run("build", TOUR, "--out", exported),
            ]);
            const results = JSON.parse(checked);
            const problems = results.filter(({ diagnostics }) => diagnostics.length > 0);
            if (problems.length > 0) throw new Error(JSON.stringify(problems, null, 2));
            cpSync(path.join(exported, "Feature Tour"), path.join(out, "tour"), { recursive: true });
            // The pages split the decks by themselves, so that they do not wait for this.
            for (const { deck, outline } of results) {
                const expected = outline.map(({ h, v }) => `${h}/${v}`).join();
                const found = Object.keys(slideRanges(readFileSync(path.join(CACHE, deck), "utf8"))).join();
                if (found !== expected) throw new Error(`${deck}: slides ${expected}, but found ${found}`);
            }
            const note = readFileSync(path.join(CACHE, TOUR), "utf8");
            writeFileSync(
                path.join(out, "tour/source.json"),
                JSON.stringify(slideSources(note, highlight)),
            );
            console.log(`${decks.size} snippets and the feature tour`);
        },
    };
}
