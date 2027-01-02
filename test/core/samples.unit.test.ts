import { complete } from "../../src/core/authoring/complete";
import { hasLook, samplesOf } from "../../src/core/authoring/samples";
import { bodies, compile } from "./memoryHost";

const files = {
    "Components/stat.md":
        '---\nprops:\n  value: \n  color:\n    description: Of the text\n---\n<b style="color: {{ props.color }}">{{ props.value }}</b>',
    "Components/pair.md": "{{ slots.left }}{{ slots.right }}",
    "Components/clock.md": "---\nexample: <!--clock-->, now\n---\n12:00",
    "Components/secret.md": "---\nexample: false\n---\n{{ slots.default }}",
    "Themes/mine/theme.yaml": "extends: meridian",
    "Themes/mine/templates/quote.md": "{{ slots.content }} {{ slots.who }}",
};
const deck = compile("# Hi", { files, properties: { theme: "mine" } });
const theme = deck.themes.get("mine");
const show = (kind: "templates" | "components", name = "mine") => {
    const samples = samplesOf(deck, deck.themes.get(name), kind);
    const body = samples.markdown.replace(/^---\n[\s\S]*?\n---\n/, "");
    return {
        ...samples,
        result: compile(body, { files, properties: { theme: name } }),
    };
};

describe("samples", () => {
    it("have a slide for each template, in the order of a talk", () => {
        const { names, result } = show("templates");
        expect(names).toEqual([
            "title",
            "toc",
            "section",
            "default",
            "wide",
            "statement",
            "quote",
        ]);
        expect(bodies(result)[6]).toMatch(/content[\s\S]*who/);
    });

    it("show components that have a look", () => {
        const { names, result } = show("components");
        const all = deck.components.all(theme);
        expect(names).toEqual(all.filter(hasLook).map(({ name }) => name));
        expect(names).toEqual(
            expect.arrayContaining(["columns", "pair", "stat", "clock", "toc"]),
        );
        for (const name of ["secret", "cite", "reference", "continued"]) {
            expect(names).not.toContain(name);
        }
        const textOf = (name: string) => bodies(result)[names.indexOf(name)];
        expect(textOf("stat")).toContain('<b style="color: ">value</b>');
        expect(textOf("clock")).toContain("12:00, now");
        expect(textOf("pair")).toMatch(/>left<[\s\S]*>right</);
    });

    it.each(deck.themes.ids())("work in the theme %s", (id) => {
        for (const kind of ["templates", "components"] as const) {
            const { names, result } = show(kind, id);
            expect(result.diagnostics).toEqual([]);
            expect(result.slides.length).toBe(names.length + 2);
        }
    });

    it("are known to the suggestions", () => {
        const at = (before: string) =>
            complete({ deck, slide: deck.slides[0], before, after: "" });
        expect(at("<!--slide template=quo")).toMatchObject({
            theme: { id: "mine" },
            items: [{ label: "quote", picture: "templates" }],
        });
        expect(at("<!--colu")?.items[0].picture).toBe("components");
        expect(at("<!--sli")?.items[0].picture).toBeUndefined();
    });
});
