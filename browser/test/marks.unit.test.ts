import { markParts } from "../runtime/marks.js";

/** As much of an element as is needed, as there is no browser here. */
const element = (found: boolean, children: string[] = []) => {
    const classes: string[] = [];
    return {
        classes,
        classList: { add: (name: string) => classes.push(name) },
        querySelector: () => (found ? {} : null),
        children: children.map((tag) => ({
            matches: (t: string) => t === tag,
        })),
    };
};

const tag = (name: string) => ({
    matches: (selector: string) => selector.split(", ").includes(name),
});

describe("classes for parts", () => {
    it("tell if a diagram has the slide for itself", () => {
        const diagram = (...others: string[]) => {
            const element = { ...tag(".mermaid"), classes: [] as string[] };
            return Object.assign(element, {
                classList: { add: (n: string) => element.classes.push(n) },
                parentElement: { children: [...others.map(tag), element] },
            });
        };
        const diagrams = [diagram("h3", "aside.notes"), diagram("h3", "p")];
        markParts({
            querySelectorAll: (selector: string) =>
                selector.endsWith(".mermaid") ? diagrams : [],
        });
        expect(diagrams.map(({ classes }) => classes)).toEqual([
            ["se-alone"],
            [],
        ]);
    });

    it("tell tasks and pictures from other items and paragraphs", () => {
        const [task, item] = [element(true), element(false)];
        const paragraphs = [
            element(true, ["img"]),
            element(true, ["video"]),
            element(true, ["img", "img"]),
            element(false, ["strong"]),
        ];
        markParts({
            querySelectorAll: (selector: string) =>
                ({ li: [task, item], p: paragraphs })[selector.split(" ")[1]] ??
                [],
        });
        expect([task.classes, item.classes]).toEqual([["se-task"], []]);
        expect(paragraphs.map(({ classes }) => classes)).toEqual([
            ["se-media", "se-single-image"],
            ["se-media"],
            ["se-media"],
            [],
        ]);
    });
});
