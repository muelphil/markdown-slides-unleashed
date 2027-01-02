import { covered } from "../runtime/sticky.js";

test.each([
    ["nothing before scrolling", { top: 60, height: 200 }, 0, 0],
    ["nothing of what is further down", { top: 150, height: 200 }, 90, 0],
    ["what is below the title", { top: 68, height: 200 }, 90, 32],
    ["no more than the element", { top: -50, height: 20 }, 300, 20],
    ["no more than was scrolled", { top: 20, height: 200 }, 10, 10],
])("a title covers %s", (_, element, scrolled, expected) => {
    expect(covered(100, element, scrolled)).toBe(expected);
});
