import { parse } from "yaml";
import { splitFrontmatter } from "../src/core/resources/frontmatter";
import { deckOptions, revealOptions } from "../src/options";
import { DEFAULT_SETTINGS } from "../src/settings";

/** What reveal.js gets for a deck with these properties. */
const fromNote = (yaml: string) => {
    const { properties } = splitFrontmatter(`---\n${yaml}\n---\n# A`, parse);
    return revealOptions({ ...deckOptions(DEFAULT_SETTINGS, properties) });
};

describe("options of reveal.js", () => {
    it.each(["margin", "width", "height", "minScale", "maxScale"])(
        "have a number for %s, also when it is written as text",
        (name) => {
            for (const value of [0, 0.25, 1600]) {
                expect(revealOptions({ [name]: value })[name]).toBe(value);
                expect(revealOptions({ [name]: `${value}` })[name]).toBe(value);
            }
        },
    );

    it("keep text that is no number", () => {
        const words = { margin: "auto", controlsLayout: "edges" };
        expect(revealOptions(words)).toMatchObject(words);
    });

    it.each([
        ['margin: "0"', 0],
        ["margin: 0", 0],
        ["margin: .2", 0.2],
        ["title: No margin", 0.04],
    ])("come from the properties of a note: %s", (yaml, margin) => {
        expect(fromNote(yaml).margin).toBe(margin);
    });

    it("change the background at once when slides do", () => {
        const background = (options: Record<string, string>) =>
            revealOptions(options).backgroundTransition;
        expect(background({ transition: "none" })).toBe("none");
        expect(background({ transition: "fade" })).toBeUndefined();
        expect(
            background({ transition: "none", backgroundTransition: "zoom" }),
        ).toBe("zoom");
    });
});
