import { complete } from "../../src/core/authoring/complete";
import { without, withoutTags } from "../../src/core/expression/filters";
import { engine, slideOptions } from "../slides";
import { compile } from "./memoryHost";

it.each([
    ["<b>bold</b> text", "bold text"],
    ["<scr<b>ipt>x", "ipt>x"],
    ["1 < 2", "1 < 2"],
])("removes the tags of %s", (html, text) => {
    expect(withoutTags(html)).toBe(text);
});

it("removes what only appears once something else is gone", () => {
    expect(without("<!<!-- a -->-- b -->c", /<!--[\s\S]*?-->/g)).toBe("c");
});

it("keeps backslashes in verbatim text of formulas", () => {
    const text = engine().process("$\\verb|\\{a_b|$", slideOptions({}));
    expect(text).toContain("\\verb|\\\\{a\\_b|");
});

it("only closes a command that has no end before the next one", () => {
    const deck = compile("# Hi");
    const first = (after: string) =>
        complete({ deck, slide: deck.slides[0], before: "<!--ci", after })
            ?.items[0].insert;
    expect(first("-->")).toBe("cite ");
    expect(first(" <!--cite a-->")).toBe("cite -->");
});
