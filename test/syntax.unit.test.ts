import { parse } from "yaml";
import { restoreCode } from "../src/markdown/code";
import type { MarkdownHost } from "../src/markdown/types";
import { drawChart, engine, slideOptions } from "./slides";

// What the engine writes for reveal.js, one small piece of syntax at a time.

const NOTES: Record<string, string> = {
    "Frame.md": "[\n<% content %>\n]\n<% footer %>\n|<%? side %>|<% author %>",
    "Outer.md": '<!-- slide template="[[Frame]]" -->\nouter <% content %>',
    "Styled.md": '<!-- slide class="styled" bg="red" -->\n<% content %>',
    "Part.md": "# Part\n\n![[Small]]",
    "Small.md": "small",
    "Loop.md": "again ![[Loop]]",
    "Line.md": "[<% content %>] <% footer %>",
};

const host = {
    vaultName: "My vault",
    parseYaml: (text: string) => parse(text),
    findMediaFile: (link: string) => `/media/${link}`,
    findFile: (link: string) => link,
    parseFile: (link: string, heading: string | null) => {
        const text = NOTES[link];
        return text && heading ? `${heading} of ${text}` : (text ?? null);
    },
} as unknown as MarkdownHost;

const render = (markdown: string, options: Record<string, unknown> = {}) =>
    restoreCode(
        engine(host).process(
            markdown,
            slideOptions({ enableDrop: false, ...options }),
        ),
    );

const OWN = /--slide-number: [\s\S]*?--h6: '[^']*'/g;
/** The comment of a slide, without numbers and headings. */
const settings = (markdown: string, options = {}) =>
    /<!-- \.slide: (.*?) ?-->/
        .exec(render(markdown, options).replace(OWN, ""))?.[1]
        .replace('style=""', "")
        .replace("; ", "; ")
        .trim();
/** What is after that comment. */
const body = (markdown: string, options = {}) =>
    render(markdown, options)
        .replace(/<!-- \.slide:.*?-->\n/g, "")
        .trim();

const same = (text: string): [string, string] => [text, text];
const FIT = (fit: string) => `object-fit: var(--se-fit, ${fit})`;

describe("annotations", () => {
    it.each([
        ['class="a b"', 'class="a b"'],
        ["class='a'", 'class="a"'],
        ["data-x", 'data-x="true"'],
        ['id="a" title="b"', 'id="a" title="b"'],
        ['style="color:red;top: 1px;"', 'style="color: red; top: 1px"'],
        ['style="--a: 1"', 'style="--a: 1"'],
        [
            'bg="#fff"',
            'style="background-color: #fff" class="has-light-background"',
        ],
        [
            'bg="navy"',
            'style="background-color: navy" class="has-dark-background"',
        ],
        ['pad="1px 2px"', 'style="padding: 1px 2px; box-sizing: border-box"'],
        [
            'border="1px solid"',
            'style="border: 1px solid; box-sizing: border-box"',
        ],
        ['opacity="0.5" color="red"', 'style="opacity: 0.5; color: red"'],
        ['filter="blur(1px)"', 'style="filter: blur(1px)"'],
        ['rotate="3"', 'style="transform: rotate(3deg)"'],
        ['rotate="-3deg"', 'style="transform: rotate(-3deg)"'],
        ['animate="fadeIn slow"', 'class="fadeIn slow"'],
        ['frag="2"', 'class="fragment" data-fragment-index="2"'],
        ['align="left"', 'style="align-self: start"'],
        ['align="right"', 'style="align-self: end"'],
        ['align="center"', 'style="align-self: center"'],
        ['align="stretch"', 'style="align-self: stretch"'],
        ['width="3"', 'width="3"'],
        [
            'drag="20 30" drop="left"',
            'style="position: absolute; left: 0%; top: 35%; height: 30%; width: 20%"',
        ],
    ])("%s on an element", (source, result) => {
        const expected = `text <!-- .element: ${result} -->`;
        expect(body(`text <!-- element ${source} -->`)).toBe(expected);
        expect(body(`text <!-- .element: ${source} -->`)).toBe(expected);
    });

    it.each([
        ['class="a"', 'class="a"'],
        [
            'bg="#123"',
            'class="has-dark-background" data-background-color="#123"',
        ],
        ['bg="[[a.jpg]]"', 'data-background-image="/media/a.jpg"'],
        ['bg="a.jpg"', 'data-background-image="a.jpg"'],
        ['bg="https://x/a.jpg"', 'data-background-image="https://x/a.jpg"'],
        [
            'data-background-image="[[a.jpg]]"',
            'data-background-image="/media/a.jpg"',
        ],
        [
            'data-background-video="[[a.mp4]]"',
            'data-background-video="/media/a.mp4"',
        ],
        ["data-auto-animate", 'data-auto-animate="true"'],
    ])("%s on a slide", (source, result) => {
        expect(settings(`<!-- slide ${source} -->\nA`)).toBe(result);
        expect(settings(`<!-- .slide: ${source} -->\nA`)).toBe(result);
        expect(settings(`A\n<!-- slide ${source} -->`)).toBe(result);
    });

    it("have the styles of a slide before its numbers", () => {
        const style = 'pad="3px" style="color: red"';
        expect(render(`<!-- slide ${style} -->\nA`)).toMatch(
            /style="color: red; padding: 3px; box-sizing: border-box; --slide-number: 1;/,
        );
    });

    it("leave other comments alone", () => {
        for (const text of ["<!-- a note -->", '<!-- class="a" -->']) {
            expect(body(`x ${text}`)).toBe(`x ${text}`);
        }
    });
});

describe("background of the deck", () => {
    it.each([
        ["#123", 'class="has-dark-background" data-background-color="#123"'],
        ["#fff", 'class="has-light-background" data-background-color="#fff"'],
        ["[[a.jpg]]", 'data-background-image="/media/a.jpg"'],
    ])("is %s on every slide", (bg, result) => {
        expect(settings("A", { bg })).toBe(result);
    });

    it("gives way to the one of a slide", () => {
        const deck = render('<!-- slide bg="red" -->\nA\n---\nB', {
            bg: "#fff",
        });
        const colors = [...deck.matchAll(/data-background-color="(.*?)"/g)];
        expect(colors.map((match) => match[1])).toEqual(["red", "#fff"]);
    });

    it("can be transparent", () => {
        const deck = render("A", { bg: "transparent" });
        expect(deck).toMatch(
            /<style>[^<]*body[^<]*rgba\(0,0,0,0\)[^<]*<\/style>/,
        );
        expect(deck).toContain('data-background-color="transparent"');
    });
});

describe("hidden slides", () => {
    it("are empty, and not counted in the content", () => {
        const [first, second] = render(
            '<!-- slide skip="true" -->\nsecret\n---\nB',
        ).split("\n---\n");
        expect(first).toContain('data-visibility="hidden"');
        expect(first).not.toContain("secret");
        expect(second).toContain("B");
    });
});

describe("pictures, video and audio", () => {
    it.each([
        [
            "![[a.jpg]]",
            `<img src="/media/a.jpg" alt="" style="${FIT("scale-down")}">`,
        ],
        [
            "![Alt *text*](a_b.jpg)",
            `<img src="/media/a_b.jpg" alt="Alt *text*" style="${FIT("scale-down")}">`,
        ],
        [
            '![](a.jpg "Title")',
            `<img src="/media/a.jpg" alt="" style="${FIT("scale-down")}">`,
        ],
        [
            "![[a.jpg|Alt]]",
            `<img src="/media/a.jpg" alt="Alt" style="${FIT("scale-down")}">`,
        ],
        [
            "![[a.jpg|30]]",
            `<img src="/media/a.jpg" alt="" style="width: 30px; ${FIT("cover")}">`,
        ],
        [
            "![[a.jpg|30x20]]",
            `<img src="/media/a.jpg" alt="" style="width: 30px; height: 20px; ${FIT("cover")}">`,
        ],
        [
            "![[a.jpg|30x]]",
            `<img src="/media/a.jpg" alt="" style="width: 30px; ${FIT("cover")}">`,
        ],
        [
            "![30x20](a.jpg)",
            `<img src="/media/a.jpg" alt="" style="width: 30px; height: 20px; ${FIT("cover")}">`,
        ],
        [
            "![Alt|30](a.jpg)",
            `<img src="/media/a.jpg" alt="Alt" style="width: 30px; ${FIT("cover")}">`,
        ],
        [
            "![[a.svg|30]]",
            `<img src="/media/a.svg" alt="" style="width: 30px; ${FIT("contain")}">`,
        ],
        [
            "![[https://x/a.png]]",
            `<img src="https://x/a.png" alt="" style="${FIT("scale-down")}">`,
        ],
        [
            "![](https://x/picture)",
            `<img src="https://x/picture" alt="" style="${FIT("scale-down")}">`,
        ],
        [
            '![[a.jpg]] <!-- element align="right" class="x" bg="red" -->',
            `<img src="/media/a.jpg" alt="" style="background-color: red; align-self: end; ${FIT("scale-down")}" class="x has-dark-background">`,
        ],
        [
            '![[a.jpg|30]] <!-- element style="object-fit: contain" -->',
            '<img src="/media/a.jpg" alt="" style="object-fit: contain; width: 30px">',
        ],
        [
            "![[v.mp4|40]]",
            `<video style="width: 40px; ${FIT("cover")}" controls=""><source src="/media/v.mp4" alt="" type="video/mp4" /></video>`,
        ],
        [
            '![[v.webm]] <!-- element controls="false" data-autoplay -->',
            `<video style="${FIT("scale-down")}" data-autoplay="true"><source src="/media/v.webm" alt="" type="video/webm" /></video>`,
        ],
        [
            "![[v.ogv]]",
            `<video style="${FIT("scale-down")}" controls=""><source src="/media/v.ogv" alt="" type="video/ogg" /></video>`,
        ],
        [
            "![[a.wav]]",
            '<audio controls=""><source src="/media/a.wav" type="audio/wav" /></audio>',
        ],
        ["![](fas fa-star)", '<i class="fas fa-star" ></i>'],
    ])("%s", (source, result) => {
        expect(body(source)).toBe(result);
    });

    it("stay in their line, and start a new one after them", () => {
        expect(body("one ![[a.jpg]] two")).toMatch(/^one <img [^>]*>\ntwo$/);
        expect(body("- ![[a.jpg]]")).toMatch(/^- <img [^>]*>$/);
        expect(body("![[a.jpg]]\nafter")).toMatch(/^<img [^>]*>\n\nafter$/);
    });

    it("in links stay Markdown", () => {
        expect(body("[![Alt](a.jpg)](https://x)")).toBe(
            "[![Alt](/media/a.jpg)](https://x)",
        );
    });

    it("of other kinds stay as they are", () => {
        for (const text of [
            '<img src="a.jpg">',
            "![](data:image/png;base64,AA)",
        ]) {
            expect(body(text)).toBe(text);
        }
    });
});

describe("grids", () => {
    const style = (attributes: string) =>
        /style="(.*?)"/.exec(body(`<grid ${attributes}>a</grid>`))?.[1];
    const place = (attributes: string) =>
        style(attributes)?.split("; display")[0];
    const flex = (attributes: string) =>
        style(`drag="30 40" drop="5 6" ${attributes}`)?.split(
            "flex-direction: ",
        )[1];

    it.each([
        [
            'drag="30 40" drop="5 6"',
            "left: 5%; top: 6%; height: 40%; width: 30%",
        ],
        [
            'drag="30x40" drop="5x6"',
            "left: 5%; top: 6%; height: 40%; width: 30%",
        ],
        [
            'drag="30 40" drop="-5 -6"',
            "left: 65%; top: 54%; height: 40%; width: 30%",
        ],
        [
            'drag="240px 280px" drop="48px 70px"',
            "left: 5%; top: 10%; height: 40%; width: 25%",
        ],
        ['drop="left"', "left: 0%; top: 0%; height: 100%; width: 50%"],
        [
            'drag="20 40" drop="center"',
            "left: 40%; top: 30%; height: 40%; width: 20%",
        ],
        [
            'drag="20 40" drop="topright"',
            "left: 80%; top: 0%; height: 40%; width: 20%",
        ],
        [
            'drag="20 40" drop="bottom"',
            "left: 40%; top: 60%; height: 40%; width: 20%",
        ],
        [
            'absolute="true" drag="50 10" drop="topleft"',
            "left: 0px; top: 0px; height: 70px; width: 480px; min-height: 70px",
        ],
    ])("%s", (source, result) => {
        expect(place(source)).toBe(`position: absolute; ${result}`);
    });

    it.each([
        ["", "column; align-items: center; justify-content: center"],
        [
            'align="left"',
            "column; align-items: flex-start; justify-content: space-evenly",
        ],
        [
            'align="topleft"',
            "column; align-items: flex-start; justify-content: flex-start",
        ],
        [
            'align="bottom"',
            "column; align-items: center; justify-content: flex-end",
        ],
        [
            'align="block"',
            "column; align-items: center; justify-content: space-evenly",
        ],
        ['flow="row"', "row; align-items: center; justify-content: center"],
        [
            'flow="row" align="topright"',
            "row; align-items: flex-start; justify-content: space-evenly",
        ],
        [
            'justify-content="end"',
            "column; align-items: center; justify-content: end",
        ],
        [
            'flow="row" align="center" justify-content="space-around"',
            "row; align-items: center; justify-content: space-around",
        ],
    ])("put their content with %s", (source, result) => {
        expect(flex(source)).toBe(result);
    });

    it("keep what is not theirs", () => {
        const grid = body(
            '<grid drag="30 40" drop="5 6" id="a" class="b">x</grid>',
        );
        expect(grid).toMatch(
            /^<div class="b" style="[^"]*" id="a" data-slides-grid="0">\nx<\/div>$/,
        );
    });

    it("can be inside each other", () => {
        const grids = body(
            '<grid drag="50 50" drop="center">\n<grid drag="50 50" drop="right">\nin\n</grid>\nout\n</grid>',
        );
        expect(grids.match(/<div /g)).toHaveLength(2);
        expect(grids.match(/<\/div>/g)).toHaveLength(2);
        expect(grids).toMatch(
            /left: 25%[\s\S]*left: 50%[\s\S]*in\n<\/div>[\s\S]*out/,
        );
    });

    it("stay text while one is open", () => {
        expect(body('<grid drag="50 50" drop="center">\nopen')).toContain(
            '<grid drag="50 50" drop="center">',
        );
    });
});

describe("more about boxes", () => {
    const box = (attributes: string, options = {}) =>
        body(`<grid drag="20 30" ${attributes}>\na\n</grid>`, options);

    it("spread their content", () => {
        expect(box('align="stretch"')).toContain("stretch-column");
        expect(box('flow="row" align="stretch"')).toContain("stretch-row");
        expect(box('justify-content="end"')).toContain("justify-content: end");
    });

    it("start at the left when slides are not centered", () => {
        expect(box("")).toContain("align-items: center");
        expect(box("", { center: false })).toContain("align-items: start");
    });

    it("can be a step", () => {
        const html = box('frag="2"');
        expect(html).toMatch(/class="[^"]*fragment/);
        expect(html).toContain('data-fragment-index="2"');
    });

    it("end where they begin, and a lonely end stays text", () => {
        expect(body("a\n</grid>\nb")).toContain("</grid>");
        expect(body('::: card <!-- element id="x" -->\na\n:::\n')).toMatch(
            /<div class="card">[\s\S]*id="x"/,
        );
    });
});

describe("canvas of a slide", () => {
    const wrap = (markdown: string, options = {}) =>
        render(markdown, { enableDrop: true, ...options });

    it("has the size of the slide", () => {
        const slide = wrap("A", { width: 1280, height: 720 });
        expect(slide).toContain(
            "height: 720px; width: 1280px; min-height: 720px",
        );
        expect(slide).toContain('class="drop"');
    });

    it("does not hold the notes", () => {
        expect(wrap("A\nnote: N\n\n- more")).toMatch(
            /A\n<\/div>\n\nnote: N\n\n- more/,
        );
        expect(wrap("A\nhint: N", { notesSeparator: "hint:" })).toMatch(
            /A\n<\/div>\n\nhint: N/,
        );
    });
});

describe("lists in steps", () => {
    const step = (index: number, more = "") =>
        `&shy;<!-- .element: ${more}class="fragment" data-fragment-index="${index}" -->`;

    it("are items with a plus or a bracket", () => {
        expect(body("- a\n+ b\n+ c")).toBe(`- a\n- ${step(1)}b\n- ${step(2)}c`);
        expect(body("1) a\n12) b")).toBe(`1. ${step(1)}a\n1. ${step(2)}b`);
        expect(body("> + q")).toBe(`> - ${step(1)}q`);
    });

    it("keep their own annotation", () => {
        expect(body('+ a <!-- element class="x" -->\n- b')).toBe(
            '- &shy;<!-- .element: class="x fragment" data-fragment-index="1" -->a \n- b',
        );
        expect(body('+ a <!-- element data-fragment-index="5" -->')).toContain(
            'data-fragment-index="5"',
        );
    });

    it("count anew on each slide", () => {
        const deck = body("+ a\n---\n+ b");
        expect(deck.match(/index="1"/g)).toHaveLength(2);
    });

    it("are not other text", () => {
        for (const text of ["a + b", "+a", "```\n+ a\n```", "x 1) y"]) {
            expect(body(text)).toBe(text);
        }
    });
});

describe("text", () => {
    it.each([
        ["a ==b== c==d==", "a <mark>b</mark> c<mark>d</mark>"],
        ["a%%hidden%%b", "ab"],
        [":smile: and :+1:", "😄 and 👍"],
        [
            ":fas_star: :far_star:",
            '<i class="fas fa-star" ></i>\n<i class="far fa-star" ></i>',
        ],
        same(":not_known: at 12:30:45"),
        ["[[Note]] and [[Note|this]]", "Note and this"],
        ["[[Note#Part]]", "Note#Part"],
        ["text ^my-id\n- item ^q", "text\n- item"],
        same("2^a and x ^b c"),
        ["<split/>", "<split></split>"],
        ["::: block\n\na\n\n:::", '<div class="block">\n\na\n\n</div>'],
    ])("%s", (source, result) => {
        expect(body(source)).toBe(result);
    });

    it("can link to notes in Obsidian", () => {
        expect(body("[[My note#Part|this]]", { enableLinks: true })).toBe(
            "[this](obsidian://open?vault=My%20vault&file=My%20note#Part)",
        );
    });
});

describe("math", () => {
    it.each([
        ["$a_b$ and $c*d$", "$a\\_b$ and $c&#42;d$"],
        ["$\\{a\\}$", "$\\\\{a\\\\}$"],
        ["$\\verb|a_b|$", "$\\verb|a\\_b|$"],
        ["$$\na_b\n\\\\\n$$", "$$ a\\_b \\\\\\\\ $$"],
        same("$5 and $6"),
        same("$ a $"),
        same("cost \\$5_ and \\$6_"),
        same("`$a_b$`"),
        same("$==a== %%b%%$"),
    ])("%s", (source, result) => {
        expect(body(source)).toBe(result);
    });
});

describe("footnotes in templates of the vault", () => {
    it("have a list on their slide, in the order of the text", () => {
        const [first, second] = render(
            "a[^x] b[^1]\n\n[^1]: one\n[^x]: *two*\n---\nc[^1]\n\n[^1]: other",
        ).split("\n---\n");
        expect(first).toContain(
            'a<sup id="fnref:x" role="doc-noteref">1</sup>',
        );
        expect(first).toContain(
            'b<sup id="fnref:1" role="doc-noteref">2</sup>',
        );
        expect(first).toMatch(
            /<li id="fn:x"[\s\S]*\*two\*[\s\S]*<li id="fn:1"[\s\S]*one/,
        );
        expect(first).not.toContain("[^");
        expect(second).toContain("other");
        expect(second).not.toContain("one");
    });
});

describe("notes in notes", () => {
    it("are included, also in what is included", () => {
        const text = body("a\n\n![[Part]]");
        expect(text).toContain("<!-- begin::[Part.md] -->\n# Part");
        expect(text).toContain("<!-- begin::[Small.md] -->\nsmall");
        expect(body("![](Part.md)")).toContain("# Part");
        expect(body("![[Part#One]]")).toContain("One of # Part");
    });

    it("stay a link when they are missing", () => {
        expect(body("![[Nowhere]]")).toBe("![[Nowhere]]");
    });
});

describe("templates of the vault", () => {
    const use = (name: string, more = "") =>
        `<!-- slide template="[[${name}]]"${more} -->\nhere`;

    it("get the slide, its blocks, and properties", () => {
        const text = body(`${use("Frame")}\n\n::: footer\nF\n:::`, {
            author: "Ada",
        });
        expect(text).toMatch(
            /^\[\s*here\s*\]\s*<div class="block">\s*F\s*<\/div>\s*\|\|Ada$/,
        );
    });

    it("show what is missing, unless it is optional", () => {
        expect(body(use("Frame"))).toMatch(
            /\]\n<% footer %>\n\|\|<% author %>$/,
        );
    });

    it("can use templates", () => {
        expect(body(use("Outer"))).toMatch(/^\[\s*outer\s+here\s*\]/);
    });

    it("can be for all slides", () => {
        const options = { defaultTemplate: "[[Frame]]" };
        expect(body("here", options)).toMatch(/^\[\s*here\s*\]/);
        expect(body('<!-- slide template="" -->\nhere', options)).toBe("here");
    });

    it("keep the settings of a slide", () => {
        expect(settings(use("Frame", ' class="a" bg="blue"'))).toBe(
            'class="a has-dark-background" data-background-color="blue"',
        );
        expect(settings(use("Styled"))).toBe(
            'class="styled has-dark-background" data-background-color="red"',
        );
    });
});

describe("numbers and headings", () => {
    it.each([
        ["c", "2"],
        ["c/t", "2/3"],
        ["h.v", "1.2"],
        ["h/v", "1/2"],
    ])("%s", (slideNumberFormat, number) => {
        const deck = body("a\n--\n<% slideNumber %>\n---\nb", {
            slideNumberFormat,
        });
        expect(deck).toBe(`a\n--\n${number}\n---\nb`);
    });

    it("reach styles, without what would break them", () => {
        const deck = render('# It\'s "a" &amp; `b` [c](d): <b>e</b>');
        const title = /--h1: '(.*?[^\\])';/.exec(deck)?.[1];
        expect(title).not.toMatch(/["<>]|[^\\]'/);
        expect(title?.replaceAll("\\", "")).toMatch(/^It's .*a.* b c3A/);
    });

    it("clear the lower headings", () => {
        const deck = render("# A\n## B\n---\n# C\n---\n## D");
        const titles = [...deck.matchAll(/--h1: '(.*?)'; --h2: '(.*?)'/g)];
        expect(titles.map((match) => match.slice(1))).toEqual([
            ["A", "B"],
            ["C", ""],
            ["C", "D"],
        ]);
    });
});

describe("slides", () => {
    it("keep their separators", () => {
        expect(body("a\n---\nb\n--\nc")).toBe("a\n---\nb\n--\nc");
        expect(body("a\n----\nb\n***\nc")).toBe("a\n----\nb\n***\nc");
        expect(body("a\n\n+++\n\nb", { separator: "\\n\\+\\+\\+\\n" })).toMatch(
            /a\s+\+\+\+\s+b/,
        );
    });

    it("do not start inside code", () => {
        const code = "```js\n---\n==a== :smile: ![[a.jpg]]\n```";
        expect(body(code)).toBe(code);
    });

    it("lose a separator at the very end", () => {
        expect(body("a\n---")).toBe("a");
    });
});

describe("charts", () => {
    it("have axes and a legend when they are asked for", () => {
        const chart = (more: string) =>
            drawChart(
                `type: line\nlabels: [a]\nseries:\n  - title: 1\n    data: [1]\n${more}`,
            );
        expect(chart("")).not.toMatch(/scales|legend/);
        expect(chart("beginAtZero: true")).toContain(
            '"scales":{"y":{"beginAtZero":true}}',
        );
        expect(chart("stacked: true")).toContain(
            '"scales":{"y":{"stacked":true},"x":{"stacked":true}}',
        );
        expect(chart("legendPosition: left")).toContain(
            '"legend":{"position":"left"}',
        );
        expect(chart("legend: false")).toContain('"legend":{"display":false}');
    });

    it("become a canvas, and other text stays", () => {
        const text = body(
            "a\n\n```chart\ntype: bar\nlabels: [x]\nseries:\n  - title: T\n    data: [1]\n```\n\nb",
        );
        expect(text).toMatch(
            /^a\n\n<canvas [^>]*data-chart="bar"[^>]*>[\s\S]*<\/canvas>\n\nb$/,
        );
    });
});

// Each of these went wrong once.
describe("mistakes that must not come back", () => {
    const place = (attributes: string) =>
        /position: absolute; (.*?);? (?:display|min)/.exec(
            body(`<grid ${attributes}>a</grid>`),
        )?.[1];

    it("a note can include itself", () => {
        expect(body("![[Loop]]")).toContain("again");
    });

    it.each([
        ['drag="30"', "left: 35%; top: 0%; height: 100%; width: 30%"],
        ['drag="30 40" drop="5"', "left: 5%; top: 0%; height: 40%; width: 30%"],
        [
            'drag="30 40" drop="nowhere"',
            "left: 35%; top: 30%; height: 40%; width: 30%",
        ],
        [
            'drag="30, 40" drop="5 , 6"',
            "left: 5%; top: 6%; height: 40%; width: 30%",
        ],
        [
            'drag="240px 40" drop="48px 10%"',
            "left: 5%; top: 10%; height: 40%; width: 25%",
        ],
    ])("a grid with %s has a place", (source, result) => {
        expect(place(source)).toBe(result);
    });

    it.each([
        "`:smile:`",
        "`==a==`",
        "`%%a%%`",
        "`[[a]]`",
        "`![[a.jpg]]`",
        "`![[Part]]`",
        '`<!-- element class="a" -->`',
        "`a[^1]`",
        "`<x/>`",
    ])("code stays as it is: %s", (code) => {
        expect(body(code)).toBe(code);
    });

    it("several annotations can be in one line", () => {
        const text =
            '<b>a</b><!-- element class="a" --> <i>b</i><!-- element class="b" -->';
        expect(body(text)).toBe(
            '<b>a</b><!-- .element: class="a" --> <i>b</i><!-- .element: class="b" -->',
        );
    });

    it("styles can contain semicolons in brackets", () => {
        expect(
            body('a <!-- element style="background: url(a;b); top: 0" -->'),
        ).toContain('style="background: url(a;b); top: 0"');
    });

    it("quotes in values do not end them", () => {
        expect(body("a <!-- element title='say \"hi\"' -->")).toContain(
            'title="say &quot;hi&quot;"',
        );
    });

    it("tags are closed by their whole name", () => {
        expect(body("<my-box/> <br/>")).toBe("<my-box></my-box> <br/>");
    });

    it("endings of files can be in capitals, and newer formats are pictures", () => {
        expect(body("![[a.PNG]]")).toContain('<img src="/media/a.PNG"');
        expect(body("![[a.avif]]")).toContain('<img src="/media/a.avif"');
    });

    it("pictures keep spaces that are written as %20", () => {
        expect(body("![](a%20b.jpg)")).toContain('src="/media/a b.jpg"');
    });

    it("pictures can be in tables", () => {
        expect(body("| ![[a.jpg\\|30]] | b |")).toMatch(
            /^\| <img src="\/media\/a.jpg" [^\n]*width: 30px[^\n]*> \| b \|$/,
        );
    });

    it("links and pictures can be in one line", () => {
        expect(body("[[a]] ![[b.jpg]]", { enableLinks: true })).toMatch(
            /^\[a\]\(obsidian:[^)]*file=a\) <img /,
        );
    });

    it("the same footnote has the same number", () => {
        const text = body("a[^1] b[^1] c[^2]\n\n[^1]: one\n[^2]: two");
        expect([...text.matchAll(/noteref">(\d)/g)].map(([, n]) => n)).toEqual([
            "1",
            "1",
            "2",
        ]);
    });

    it("blocks fill a template in the middle of a line", () => {
        const text = body(
            '<!-- slide template="[[Line]]" -->\nhere\n\n::: footer\nF\n:::',
        );
        expect(text.match(/here/g)).toHaveLength(1);
        expect(text.match(/<div/g)).toHaveLength(1);
        expect(text.match(/<\/div>/g)).toHaveLength(1);
    });
});
