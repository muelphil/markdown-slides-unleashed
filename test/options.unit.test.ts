import { parse } from "yaml";
import { splitFrontmatter } from "../src/core/resources/frontmatter";
import { deckOptions, revealOptions as forReveal } from "../src/options";
import { DEFAULT_SETTINGS } from "../src/settings";

describe("revealOptions numeric coercion", () => {
    test("margin string '0' is coerced to number 0", () => {
        const result = forReveal({ margin: "0" });
        expect(result.margin).toBe(0);
        expect(typeof result.margin).toBe("number");
    });

    test("margin string '0.1' is coerced to number 0.1", () => {
        const result = forReveal({ margin: "0.1" });
        expect(result.margin).toBe(0.1);
        expect(typeof result.margin).toBe("number");
    });

    test("margin number 0 remains number 0", () => {
        const result = forReveal({ margin: 0 });
        expect(result.margin).toBe(0);
        expect(typeof result.margin).toBe("number");
    });

    test("margin number 0.04 remains number 0.04", () => {
        const result = forReveal({ margin: 0.04 });
        expect(result.margin).toBe(0.04);
        expect(typeof result.margin).toBe("number");
    });

    test("width string '960' is coerced to number 960", () => {
        const result = forReveal({ width: "960" });
        expect(result.width).toBe(960);
        expect(typeof result.width).toBe("number");
    });

    test("height string '700' is coerced to number 700", () => {
        const result = forReveal({ height: "700" });
        expect(result.height).toBe(700);
        expect(typeof result.height).toBe("number");
    });

    test("non-numeric string value for margin is left as-is", () => {
        const result = forReveal({ margin: "auto" });
        expect(result.margin).toBe("auto");
    });

    test("multiple numeric props are all coerced", () => {
        const result = forReveal({
            margin: "0",
            width: "1920",
            height: "1080",
            minScale: "0.2",
            maxScale: "2.0",
        });
        expect(result.margin).toBe(0);
        expect(result.width).toBe(1920);
        expect(result.height).toBe(1080);
        expect(result.minScale).toBe(0.2);
        expect(result.maxScale).toBe(2.0);
    });

    test("non-numeric reveal props are not coerced", () => {
        const result = forReveal({
            transition: "slide",
            controlsLayout: "bottom-right",
        });
        expect(result.transition).toBe("slide");
        expect(result.controlsLayout).toBe("bottom-right");
    });

    test("backgrounds change at once when slides do", () => {
        const background = (options: Record<string, string>) =>
            forReveal(options).backgroundTransition;
        expect(background({ transition: "none" })).toBe("none");
        expect(background({ transition: "fade" })).toBeUndefined();
        expect(
            background({ transition: "none", backgroundTransition: "zoom" }),
        ).toBe("zoom");
    });
});

describe("splitFrontmatter + revealOptions round-trip", () => {
    test("margin: '0' from YAML frontmatter is coerced to number", () => {
        const input = '---\nmargin: "0"\n---\n\n# Slide';
        const { properties: yamlOptions } = splitFrontmatter(input, parse);
        const options = deckOptions(DEFAULT_SETTINGS, yamlOptions);
        const revealOptions = forReveal({ ...options });
        expect(revealOptions.margin).toBe(0);
        expect(typeof revealOptions.margin).toBe("number");
    });

    test("margin: 0 from YAML frontmatter stays as number", () => {
        const input = "---\nmargin: 0\n---\n\n# Slide";
        const { properties: yamlOptions } = splitFrontmatter(input, parse);
        const options = deckOptions(DEFAULT_SETTINGS, yamlOptions);
        const revealOptions = forReveal({ ...options });
        expect(revealOptions.margin).toBe(0);
        expect(typeof revealOptions.margin).toBe("number");
    });

    test("margin: 0.04 from YAML frontmatter stays as number", () => {
        const input = "---\nmargin: 0.04\n---\n\n# Slide";
        const { properties: yamlOptions } = splitFrontmatter(input, parse);
        const options = deckOptions(DEFAULT_SETTINGS, yamlOptions);
        const revealOptions = forReveal({ ...options });
        expect(revealOptions.margin).toBe(0.04);
        expect(typeof revealOptions.margin).toBe("number");
    });
});
