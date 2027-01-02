import { headingBreaks } from "../../src/core/deck/breaks";
import { takeSubtitle } from "../../src/core/deck/subtitle";
import { compile } from "./memoryHost";

const meridian = { theme: "meridian" };
const titles = (
    markdown: string,
    properties: Record<string, unknown> = {},
): string[] =>
    compile(markdown, {
        properties: { splitAtHeadings: true, ...properties },
    }).slides.map(({ title }) => title);
const pieces = (source: string) => {
    const starts = [0, ...headingBreaks(source)];
    return starts.map((start, n) => source.slice(start, starts[n + 1]).trim());
};

describe("subtitle from the title slide", () => {
    it("is the text below the title", () => {
        expect(takeSubtitle("# A\n\nOne **two**\nthree\n\n- x")).toEqual({
            subtitle: "One **two**\nthree",
            rest: "# A\n\n- x",
        });
        expect(takeSubtitle("# A\nRight below").subtitle).toBe("Right below");
        expect(takeSubtitle("One\n\nTwo").subtitle).toBe("One\n\nTwo");
    });

    it("leaves what is more than text", () => {
        for (const block of [
            "- a",
            "1. a",
            "> a",
            "![[a.png]]",
            "| a |",
            '<div class="card">',
            "```js\na\n```",
            "$$a$$",
            "Title\n=====",
        ]) {
            expect(takeSubtitle(`${block}\n\nText`)).toEqual({
                subtitle: "",
                rest: `${block}\n\nText`,
            });
        }
    });

    it("is used unless the properties have one", () => {
        const show = (properties: Record<string, unknown>) =>
            compile("# A\n\nFrom the slide", {
                properties: { ...meridian, ...properties },
            }).markdown;
        expect(show({})).toMatch(
            /mr-subtitle">\s*<div class="se-subtitle">\s*From the slide\s*<\/div>/,
        );
        expect(show({ subtitle: null })).toContain("se-subtitle");
        const own = show({ subtitle: "Own" });
        expect(own).toContain('mr-subtitle">Own<');
        expect(own).toMatch(/mr-title-extra">[\s\S]*From the slide/);
    });
});

describe("sections on slides", () => {
    const second = (text: string) =>
        compile(`# A\n\n---\n${text}`, { properties: meridian });

    it("have no title on the slide, but count", () => {
        const deck = second("## S\n\n### B\n\n```md\n## Code\n```");
        expect(deck.markdown).not.toMatch(/^## S/m);
        expect(deck.markdown).toContain("## Code");
        expect(deck.slides[1].headings.map(({ title }) => title)).toEqual([
            "A",
            "S",
            "B",
        ]);
    });

    it("show when the slide has nothing else, or is a section", () => {
        expect(second("## S").markdown).toMatch(/^## S/m);
        expect(
            second("<!--slide template=section-->\n## S\n\nText").markdown,
        ).toMatch(/^## S/m);
    });
});

describe("split at headings", () => {
    it("starts a slide at each H2, and at an H3 after another heading", () => {
        expect(pieces("### A\n\na\n\n### B\n### C\n#### D")).toEqual([
            "### A\n\na",
            "### B",
            "### C\n#### D",
        ]);
        expect(pieces("Text\n\n### A")).toHaveLength(1);
        expect(pieces("Text\n\n## S\n\n## T")).toHaveLength(3);
        expect(pieces("<!-- todo -->\n## S")).toHaveLength(1);
    });

    it("takes settings and the section along", () => {
        expect(
            pieces(
                "### A\n\na\n\n<!--slide template=wide-->\n<!-- .slide: bg=red -->\n\n### B\n\n<!--slide clear=h2-->\n## S\n\nb\n\n{% slide class=x %}\n### C",
            ),
        ).toEqual([
            "### A\n\na",
            "<!--slide template=wide-->\n<!-- .slide: bg=red -->\n\n### B",
            "<!--slide clear=h2-->\n## S\n\nb",
            "{% slide class=x %}\n### C",
        ]);
    });

    it("leaves code, comments and the inside of blocks alone", () => {
        for (const block of [
            "```\n### B\n```",
            "<!--\n### B\n-->",
            "%%\n### B\n%%",
            "<!--columns-->\n### B\n\n### C\n<!--columns-end-->",
            "{% if a %}\n### B\n{% endif %}",
            '<div class="a">\n\n### B\n\n</div>',
            "::: block\n### B\n:::",
        ]) {
            expect(pieces(`### A\n\n${block}\n\n### Z`)).toEqual([
                `### A\n\n${block}`,
                "### Z",
            ]);
        }
    });

    it("is off unless it is asked for", () => {
        const text = "### A\n\n### B";
        expect(titles(text, { splitAtHeadings: false })).toEqual(["B"]);
        expect(titles(text)).toEqual(["A", "B"]);
    });

    it("keeps separators, and slides below each other", () => {
        const deck = compile("### A\n### B\n\n---\n### C\n\n--\n### D\n### E", {
            properties: { splitAtHeadings: true },
        });
        expect(deck.slides.map(({ h, v }) => [h, v])).toEqual([
            [0, 0],
            [1, 0],
            [2, 0],
            [2, 1],
            [2, 2],
        ]);
        expect(deck.slides.map(({ line }) => line)).toEqual([0, 1, 4, 7, 8]);
        expect(deck.markdown.match(/^---$/gm)).toHaveLength(2);
        expect(deck.markdown.match(/^--$/gm)).toHaveLength(2);
    });

    it("leaves the title slide to the title", () => {
        const text = "## S\n\n### A\n\n### B";
        expect(titles(`# T\n\nText\n\n${text}`, meridian)).toEqual([
            "T",
            "S",
            "A",
            "B",
        ]);
        expect(titles(text, { ...meridian, title: "T" })).toHaveLength(4);
        const { slides } = compile(text, {
            properties: { ...meridian, title: "T", splitAtHeadings: true },
        });
        expect(slides.map(({ line }) => line)).toEqual([-1, 0, 2, 4]);
        // Without a title, there is nothing to show on a slide of its own.
        expect(titles(text, meridian)).toEqual(["S", "A", "B"]);
        expect(
            titles(`<!--slide template=default-->\n${text}`, {
                ...meridian,
                title: "T",
            }),
        ).toEqual(["S", "A", "B"]);
    });

    it("shows sections with the list of their slides", () => {
        const show = (settings: string, splitAtHeadings = true) =>
            compile(`# T\n\n---\n${settings}\n## S\n\nWhy\n\n### A`, {
                properties: { ...meridian, splitAtHeadings },
            }).markdown;
        expect(show("")).toMatch(
            /mr-section[\s\S]*## S[\s\S]*Why[\s\S]*mr-agenda/,
        );
        expect(show("<!--slide agenda=false-->")).not.toContain("mr-agenda");
        expect(show("<!--slide template=default-->")).not.toMatch(/mr-section/);
        expect(show("", false)).not.toContain("mr-section");
    });
});
