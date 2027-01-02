import { isDrawnByHand } from "../runtime/diagrams.js";
import { largest } from "../runtime/fit.js";

describe("size of diagrams", () => {
    it("is the largest one that fits", () => {
        expect(largest(120, 558, (value: number) => value <= 433)).toBe(433);
        expect(largest(120, 558, (value: number) => value <= 120)).toBe(120);
    });

    it("stays when even a small one does not fit", () => {
        expect(largest(120, 558, () => false)).toBeNull();
    });
});

describe("drawn by hand", () => {
    const byHand = { look: "handDrawn" };

    it("are only diagrams that Mermaid can draw that way", () => {
        const front = "---\nconfig: {}\n---\n";
        expect(isDrawnByHand(`${front}flowchart LR\nA-->B`, byHand)).toBe(true);
        expect(isDrawnByHand(`${front}sequenceDiagram`, byHand)).toBe(false);
    });

    it("needs the setting", () => {
        expect(isDrawnByHand("flowchart LR\nA-->B", { look: "classic" })).toBe(
            false,
        );
    });
});
