import { notesPattern, splitNotes } from "../../src/core/deck/split";
import { drawChart, engine, slideOptions } from "../slides";
import { bodies, compile } from "./memoryHost";

describe("YAML block at the start of a slide", () => {
    const block = '```yaml\nbg: "#fbe3c4"\nmood: calm\n```\n\n{{ vars.mood }}';
    const slides = (markdown: string, slideYaml = true) =>
        compile(markdown, { properties: { slideYaml } });

    it("sets the same as a command", () => {
        const deck = slides(`# A\n\n---\n\n${block}`);
        expect(deck.markdown).toContain('bg="#fbe3c4"');
        expect(bodies(deck)[1]).toContain("calm");
        expect(bodies(deck)[1]).not.toContain("```");
        expect(slides(block, false).markdown).toContain("```yaml");
    });

    it("can follow a command, and hides slides", () => {
        const deck = slides(`<!--slide class=a-->\n${block}`);
        expect(deck.markdown).toMatch(/class="a[^"]*"/);
        expect(deck.markdown).toContain('bg="#fbe3c4"');
        const hidden = slides("A\n\n---\n```yaml\nskip: true\n```\nB");
        expect(hidden.slides).toHaveLength(1);
    });

    it("leaves other blocks alone and reports mistakes", () => {
        expect(slides(`Text\n\n${block}`).markdown).toContain("```yaml");
        const deck = slides('```yaml\n"a b": 1\nbg: red\n```\nB');
        expect(deck.markdown).toContain('bg="red"');
        expect(deck.diagnostics[0].message).toContain('"a b"');
    });
});

describe("inline code", () => {
    it("is not joined with the next one", () => {
        const [body] = bodies(
            compile("`a=b` | A thing: `c`, `d: e` and `` ` ``"),
        );
        expect(body).toBe(
            "`a=b` | A thing: `c`, <code>d&#58; e</code> and `` ` ``",
        );
    });
});

describe("speaker notes", () => {
    it("start at the beginning of a line only", () => {
        const text = "In any other note:\n\n note: Say `note:` twice";
        const parts = text.split(new RegExp(notesPattern(), "gmi"));
        expect(parts).toEqual(["In any other note:\n\n", " Say `note:` twice"]);
    });
});

describe("colors of charts", () => {
    const colors = (chart: string) => {
        const text = drawChart(chart, { chartColors: ["#111111", "#222222"] });
        return JSON.parse(/<!--\s*([\s\S]*?)-->/.exec(text)[1]).data
            .datasets[0];
    };
    const data =
        "labels: [A, B, C]\nseries:\n  - title: X\n    data: [1, 2, 3]";

    it("differ by label in a pie, and by series elsewhere", () => {
        const all = ["#111111", "#222222", "#111111"];
        expect(colors(`type: pie\n${data}`).backgroundColor).toEqual(all);
        expect(
            colors(`type: bar\n${data}\nlabelColors: true`).backgroundColor,
        ).toEqual(all);
        expect(colors(`type: bar\n${data}`).backgroundColor).toBe("#111111");
        expect(colors(`type: line\n${data}\nfill: true`)).toMatchObject({
            fill: true,
            borderColor: "#111111",
            backgroundColor: "#11111140",
        });
    });
});

describe("charts", () => {
    const draw = (source: string) => drawChart(source);
    const read = (source: string) =>
        JSON.parse(/<!--\n([\s\S]*)-->/.exec(draw(source))[1]);

    it("stay code while something is missing", () => {
        const start =
            "type: bar\nlabels: [a, b]\nseries:\n  - title: N\n    data: ";
        expect(draw(`${start}[1, 2`)).toBeNull();
        expect(draw("type: bar")).toBeNull();
        expect(draw("")).toBeNull();
        expect(read(start).data.datasets[0].data).toEqual([]);
    });

    it("take everything that YAML can write", () => {
        const { data } = read(
            'type: line\nlabels:\n  - "Jan, Feb"\n  - 2021\nseries:\n  - title: a --> b\n    data: [.5, -2]\n    tension: 0.4\n  - title: 7\n    data: [1, null]\n    fill: true',
        );
        expect(data.labels).toEqual(["Jan, Feb", "2021"]);
        expect(data.datasets).toMatchObject([
            { label: "a --> b", data: [0.5, -2], tension: 0.4 },
            { label: "7", data: [1, null], fill: true },
        ]);
        expect(data.datasets[0]).not.toHaveProperty("fill");
    });

    it("work with colors of Obsidian where there is no Obsidian", () => {
        const source =
            "type: pie\nlabels: [a]\nuseThemeColors: true\nseries:\n  - data: [1]";
        expect(read(source).data.datasets[0].backgroundColor).toHaveLength(1);
    });
});

/** A slide without its first line, which has its settings. */
const process = (slide: string) =>
    engine()
        .process(slide, slideOptions({ enableDrop: false }))
        .replace(/^<!-- \.slide:.*-->\n/, "");

describe("grids", () => {
    const place = (tag: string) => process(`${tag}text</grid>`);

    it("without properties are no error", () => {
        expect(place("<grid>")).toContain("text</div>");
    });

    it("stay text while the first tag is not finished", () => {
        const tag = '<grid drag="40 30"\n';
        expect(place(tag)).toBe(`${tag}text</grid>`);
    });

    it("can have single quotes", () => {
        expect(place("<grid drag='40 30' drop='left'>")).toBe(
            place('<grid drag="40 30" drop="left">'),
        );
    });
});

describe("footnotes of templates", () => {
    it("stay text while the bracket is missing", () => {
        const text = "Text [^1 more\n\nA [link](https://example.com)";
        expect(process(text)).toBe(text);
    });

    it("keep the text between two of the same", () => {
        expect(process("a [^1] b [^1] c\n\n[^1]: N")).toMatch(
            /^a<sup.*b<sup.*c$/m,
        );
    });
});

describe("speaker notes in comments of Obsidian", () => {
    const text = "A\n%%\nFirst\n%%\n- a\n%%Second, 50%%%\n- b %%hidden%%\n";

    it("are comments on their own lines, and what is after the word", () => {
        const { body, marker, notes } = splitNotes(`${text}\nnote:\nThird`, {});
        expect(body).toBe("A\n- a\n- b %%hidden%%\n\n");
        expect(marker + notes).toBe("note:\nFirst\n\nSecond, 50%\n\nThird");
    });

    it("keep their order, and can each take a click", () => {
        const source = "note: One\n%%\nnote: Two\n%%";
        const { notes } = splitNotes(source, { noteClicks: true });
        expect(notes).toBe("\nOne\n\n[click]\n\nTwo");
    });

    it("start with the word that the deck uses", () => {
        const notes = (notesSeparator: string) =>
            splitNotes("%%Hi%%", { notesSeparator });
        expect(notes("notes?:").marker).toBe("note:");
        expect(notes("\\?\\?").marker).toBe("??");
    });

    it("are not in code, and can be turned off", () => {
        const code = "```\n%%\nx\n%%\n```";
        expect(splitNotes(code, {}).body).toBe(code);
        const off = splitNotes(text, { commentNotes: false });
        expect(off).toEqual({ body: text, marker: "", notes: "" });
    });
});
