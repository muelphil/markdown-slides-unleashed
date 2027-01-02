import { isPie, mermaidPie, pelePie } from "../runtime/pie.js";

describe("text of pies", () => {
    it("finds pies below front matter and comments", () => {
        expect(isPie('pie title Sites\n "A" : 1')).toBe(true);
        expect(isPie("---\nconfig: {}\n---\n%% note\npie\n")).toBe(true);
        expect(isPie("%% a\r\n%% b %% c\r\n\r\npie")).toBe(true);
        expect(isPie("flowchart LR\n  pie --> cake")).toBe(false);
        expect(isPie("---\ntitle: pie\n---\nflowchart LR")).toBe(false);
    });

    it("gives Mermaid a size for each text", () => {
        expect(mermaidPie.variables({ fontSize: "40px" })).toEqual({
            fontSize: "40px",
            pieTitleTextSize: "40px",
            pieSectionTextSize: "35px",
            pieLegendTextSize: "35px",
        });
    });

    it("keeps the sizes of the author", () => {
        const variables = { fontSize: "40px", pieLegendTextSize: "20px" };
        expect(mermaidPie.variables(variables)).toMatchObject(variables);
    });

    it("changes nothing without a size", () => {
        expect(
            mermaidPie.variables({ fontSize: undefined, pie1: "red" }),
        ).toEqual({ pie1: "red" });
    });

    it("draws text no larger than the slices", () => {
        expect(pelePie.fontSize(30)).toBe(30);
        expect(pelePie.fontSize(120)).toBe(pelePie.fontSize(60));
    });
});
