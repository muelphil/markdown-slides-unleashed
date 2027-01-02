import { readFileSync } from "node:fs";
import { join } from "node:path";
import { nextHidden } from "../runtime/ahead.js";
import { stepThroughCode } from "../runtime/code.js";

/** As much of an element as is needed, as there is no browser here. */
const element = (...names: string[]) => {
    const classes = new Set(names);
    return {
        classes,
        classList: {
            add: (name: string) => classes.add(name),
            contains: (name: string) => classes.has(name),
            toggle: (name: string, on: boolean) =>
                on ? classes.add(name) : classes.delete(name),
        },
    };
};

/** One copy of the code, such as "x--" with its first line highlighted. */
const code = (marks: string) => {
    const lines = [...marks].map((mark) =>
        element(...(mark === "x" ? ["highlight-line"] : [])),
    );
    const scroll: (() => void)[] = [];
    return {
        ...element(),
        lines,
        scrollTop: 0,
        querySelectorAll: () => lines,
        addEventListener: (_: string, listen: () => void) =>
            scroll.push(listen),
        scrollTo(top: number) {
            this.scrollTop = top;
            for (const listen of scroll) listen();
        },
        shown: () =>
            lines
                .map(({ classes }) =>
                    classes.has("highlight-line") ? "x" : "-",
                )
                .join(""),
    };
};

describe("steps through code", () => {
    let update: () => void;
    beforeEach(() => {
        (global as any).MutationObserver = class {
            constructor(callback: () => void) {
                update = callback;
            }
            observe() {}
        };
    });

    const start = () => {
        const [base, ...steps] = ["x--", "-x-", "--x"].map(code);
        const wrapper = {
            ...element(),
            querySelectorAll: () => steps,
            querySelector: () => base,
        };
        stepThroughCode({ querySelectorAll: () => [wrapper] });
        return { base, steps, wrapper };
    };

    it("change the lines of the first copy, also when going back", () => {
        const { base, steps, wrapper } = start();
        expect(wrapper.classes).toContain("se-in-place");
        expect(base.shown()).toBe("x--");
        for (const [step, visible, shown] of [
            [0, true, "-x-"],
            [1, true, "--x"],
            [1, false, "-x-"],
            [0, false, "x--"],
        ] as const) {
            steps[step].classList.toggle("visible", visible);
            update();
            expect(base.shown()).toBe(shown);
        }
    });

    it("follow the latest step when it scrolls", () => {
        const { base, steps } = start();
        steps[0].classList.toggle("visible", true);
        steps[0].scrollTo(40);
        steps[1].scrollTo(80);
        expect(base.scrollTop).toBe(40);
    });
});

describe("slide changes", () => {
    it("prepare the next slide that is not there yet", () => {
        const slides = ["none", "block", "block", "none", "none"].map(
            (display, id) => ({ id, style: { display } }),
        );
        expect(nextHidden(slides, 1)?.id).toBe(3);
        expect(nextHidden(slides, 4)).toBeUndefined();
    });

    it("use the changed copies of Reveal and its charts", () => {
        const read = (file: string) =>
            readFileSync(join("build", file), "utf-8");
        expect(read("dist/reveal.js")).not.toContain(
            'classList.remove("past"),t',
        );
        expect(read("plugin/chart/plugin.js")).toContain("chart.reset()");
    });
});
