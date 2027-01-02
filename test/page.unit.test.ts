import { ALL_LIBRARIES, type Libraries } from "../src/presentation/libraries";
import { type PageContent, renderPage } from "../src/presentation/page";

const NOTHING = Object.fromEntries(
    Object.keys(ALL_LIBRARIES).map((name) => [name, false]),
) as unknown as Libraries;

const page = (changes: Partial<PageContent> = {}) =>
    renderPage({
        title: "Talk",
        base: "/",
        slides: [["<h1>One</h1>"], ["<h1>Two</h1>", "<p>Below</p>"]],
        firstStyle: { address: "/dist/theme/black.css" },
        highlight: "/plugin/highlight/zenburn.css",
        themeStyles: [],
        stylesheets: [],
        css: ":root { --se-slides-total: 3; }",
        scripts: [],
        libraries: NOTHING,
        mathEngine: "katex",
        editMode: false,
        behaviors: [],
        options: {},
        ...changes,
    });

const positions = (text: string, ...parts: string[]) =>
    parts.map((part) => text.indexOf(part));

test("slides below each other are in a section of their own", () => {
    const sections = page().match(/<\/?section/g);
    expect(sections).toEqual([
        "<section",
        "</section",
        "<section",
        "<section",
        "</section",
        "<section",
        "</section",
        "</section",
    ]);
});

test.each<[keyof Libraries, string]>([
    ["usesIcons", "dist/fontawesome/all.min.js"],
    ["usesCode", "plugin/highlight/highlight.js"],
    ["usesMath", "plugin/math/math.js"],
    ["usesDiagrams", "plugin/pele/pele.global.js"],
    ["usesCharts", "plugin/chart/plugin.js"],
])("a page loads a library only when the deck %s", (name, script) => {
    expect(page()).not.toContain(script);
    const libraries = { ...NOTHING, [name]: true };
    expect(page({ libraries })).toContain(`src="/${script}"`);
});

test("the grid editor is only there in edit mode", () => {
    expect(page()).not.toContain("grid-editor.js");
    expect(page({ editMode: true })).toContain('src="/plugin/grid-editor.js"');
});

test("scripts of users and extensions are there before the deck starts", () => {
    const text = page({
        scripts: ["/my-plugin.js", "https://example.com/lib.js"],
        behaviors: [{ settings: { id: "demo" }, setup: "function () {}" }],
    });
    const order = positions(
        text,
        'src="/plugin/runtime.js"',
        '<script src="/my-plugin.js"></script>',
        '<script src="https://example.com/lib.js"></script>',
        'SlidesUnleashed.use({ ...{"id":"demo"}, setup: function () {} });',
        "SlidesUnleashed.start(",
    );
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("styles go from general to special", () => {
    const text = page({
        firstStyle: { css: ".first {}" },
        themeStyles: [".theme {}"],
        stylesheets: ["/own.css"],
        libraries: { ...NOTHING, usesCode: true },
    });
    const order = positions(
        text,
        "css/slides-unleashed.css",
        ".first {}",
        "zenburn.css",
        ".theme {}",
        "own.css",
        "--se-slides-total",
    );
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
});

test("nothing in a deck can end the scripts of the page", () => {
    const evil = "</script><script>alert(1)</script><!-- <script>";
    const text = page({
        title: evil,
        slides: [[evil]],
        options: { title: evil },
        stylesheets: [`"><script>alert(1)</script>`],
    });
    expect(text).not.toContain("<script>alert");
    expect(text.match(/<script\b/g)?.length).toBe(
        text.match(/<\/script>/g)?.length,
    );
    expect(text.match(/<!--/g)).toHaveLength(1);
});
