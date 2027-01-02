const LINES = ".hljs-ln tr";
const STEPS = ":scope > code.fragment";

/**
 * Reveal lays a full copy of the code on top for every step. All of it is
 * drawn again each time, which blinks. Here, the first copy stays and only
 * the lines that change do so. The others stay as invisible steps.
 */
export function stepThroughCode(root: HTMLElement): void {
    for (const wrapper of root.querySelectorAll(".code-wrapper")) {
        const steps = [...wrapper.querySelectorAll(STEPS)];
        const code = wrapper.querySelector(":scope > code");
        if (steps.length === 0) continue;
        const own = marksOf(code);
        const marks = new Map(steps.map((step) => [step, marksOf(step)]));
        const lines = [...code.querySelectorAll(LINES)];
        const latest = () =>
            steps.findLast((step) => step.classList.contains("visible"));
        const update = () => {
            const step = latest();
            const shown = step ? marks.get(step) : own;
            lines.forEach((line, index) => {
                line.classList.toggle("highlight-line", shown[index]);
            });
        };
        const observer = new MutationObserver(update);
        for (const step of steps) {
            observer.observe(step, { attributeFilter: ["class"] });
            // Reveal scrolls the copy to its lines.
            step.addEventListener("scroll", () => {
                if (step === latest()) code.scrollTop = step.scrollTop;
            });
        }
        wrapper.classList.add("se-in-place");
        update();
    }
}

const marksOf = (code: Element) =>
    [...code.querySelectorAll(LINES)].map((line) =>
        line.classList.contains("highlight-line"),
    );
