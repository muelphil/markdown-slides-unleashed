import { parse } from "yaml";
import { toHtml } from "../src/markdown/html";
import type { MarkdownHost } from "../src/markdown/types";
import { engine, slideOptions, vault } from "./slides";

const NOTES: Record<string, string> = {
    "Frame.md":
        '<!-- slide class="frame" bg="red" style="color: red" -->\n<% content %>',
};
const host: MarkdownHost = {
    vaultName: "My vault",
    parseYaml: (text) => parse(text) as unknown,
    findMediaFile: (link) => (link === "gone.png" ? null : `/media/${link}`),
    parseFile: (link) => NOTES[link] ?? null,
};
const plain = slideOptions({ enableDrop: false });
const slides = (markdown: string, options = plain) =>
    engine(host).render(markdown, options);
const first = (markdown: string) => slides(markdown)[0].text;

test("a picture can have a mark for CSS after its name", () => {
    const files = vault(
        {},
        { "a b.png": "Pictures/a b.png", "x#1.png": "x#1.png" },
    );
    const deck = (markdown: string) => {
        const made = engine(files);
        return { html: made.process(markdown, plain), media: [...made.media] };
    };
    const marked = deck("![[a b.png#center|300]]");
    expect(marked.html).toMatch(
        /<img src="Pictures\/a b\.png#center".*width: 300px/,
    );
    expect(marked.media).toEqual(["Pictures/a b.png"]);
    expect(deck("![[x#1.png]]").html).toContain('src="x#1.png"');
    expect(deck("![[gone.png#center]]").html).toContain(
        'src="gone.png#center"',
    );
    expect(deck("![[Note#Heading]]").html).not.toContain("<img");
});

test("slides are numbered from left to right, then down", () => {
    const places = slides("a\n---\r\nb\n--\nc\r\n---\n").map(({ h, v }) => [
        h,
        v,
    ]);
    expect(places).toEqual([
        [0, 0],
        [1, 0],
        [1, 1],
        [2, 0],
    ]);
});

test("slides with the same text each have their own canvas", () => {
    for (const { text } of slides("same\n---\nsame", slideOptions({}))) {
        expect(text.match(/same/g)).toHaveLength(1);
        expect(text.match(/<div/g)).toHaveLength(1);
    }
});

test("text of a slide has no special meaning for the page", () => {
    expect(first("$& costs $1")).toContain("$& costs $1");
});

test("a slide that did not change is not made again", () => {
    const findMediaFile = jest.fn((link: string) => link);
    const renderer = engine({ ...host, findMediaFile });
    const deck = (end: string) => `![[a.png]]\n---\n${end}`;
    renderer.render(deck("B"), plain);
    renderer.render(deck("C"), plain);
    expect(findMediaFile).toHaveBeenCalledTimes(1);
    renderer.clear();
    renderer.render(deck("C"), plain);
    expect(findMediaFile).toHaveBeenCalledTimes(2);
});

test("grids have the same numbers, whether a slide is new or not", () => {
    const grid = '<grid drag="50 50" drop="left">\nA\n</grid>';
    const renderer = engine(host);
    const one = renderer.process(`${grid}\n---\n${grid}`, plain);
    expect(renderer.process(`${grid}\n---\n${grid}`, plain)).toBe(one);
});

test("the files of a deck are known for an export", () => {
    const renderer = engine(host);
    renderer.process(
        '![[a.png]]\n\n![](b.mp4)\n---\n<!-- slide bg="[[ridge.jpg]]" -->\n![](https://example.com/c.png)',
        plain,
    );
    const files = [...renderer.media].filter((file) => file.startsWith("/"));
    expect(files.sort()).toEqual([
        "/media/a.png",
        "/media/b.mp4",
        "/media/ridge.jpg",
    ]);
});

test("notes are apart from the slide", () => {
    const [slide] = slides("Text\n\nnote: Say *this*");
    expect(slide.text).not.toContain("this");
    expect(slide.notes.trim()).toBe("Say *this*");
});

test("a slide adds to the settings of its template", () => {
    const text = first(
        '<!-- slide template="[[Frame]]" class="mine" style="margin: 0" -->\nA',
    );
    expect(text).toMatch(
        /class="[^"]*frame[^"]*mine|class="[^"]*mine[^"]*frame/,
    );
    expect(text).toContain("color: red");
    expect(text).toContain("margin: 0");
});

test("marks without an end stay as they are", () => {
    expect(first("::: warning\nText")).toContain("::: warning");
    expect(first('<grid drag="50 50">\nText')).toContain("<grid");
});

test("a box has the name after the colons as its class", () => {
    expect(first("::: warning\nText\n:::")).toMatch(
        /<div[^>]*class="[^"]*warning/,
    );
});

test("a formula with < does not start an element", () => {
    const html = toHtml(first("Since $a<b$ and $b<c$"));
    expect(html).not.toMatch(/<b/);
});

test("an overlay is no slide, but its links work", () => {
    const text = engine(host).renderPart("![[logo.svg]]", plain);
    expect(text).toContain("/media/logo.svg");
    expect(text).not.toContain(".slide:");
});

test("headings start no slides here, because the compiler did that", () => {
    const options = slideOptions({ splitAtHeadings: true });
    expect(slides("### A\n\n### B", options)).toHaveLength(1);
});
