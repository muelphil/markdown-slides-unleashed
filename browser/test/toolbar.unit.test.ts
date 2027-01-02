import { distance } from "../runtime/toolbar.js";

const box = { left: 10, right: 50, top: 10, bottom: 50 };

test.each([
    ["in the box", 20, 20, 0],
    ["beside it", 90, 30, 40],
    ["above it", 30, 0, 10],
    ["at a corner", 53, 54, 5],
])("distance > %s", (_, x, y, expected) => {
    expect(distance(box, x, y)).toBe(expected);
});
