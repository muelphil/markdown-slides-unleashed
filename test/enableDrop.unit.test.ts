import { engine, slideOptions } from "./slides";

test("a slide that places nothing is in a grid of its size", () => {
    const html = (enableDrop: boolean) =>
        engine().process("# Hello", slideOptions({ enableDrop }));
    expect(html(true)).toMatch(/<div [^>]*position: absolute[^>]*>\s*# Hello/);
    expect(html(false)).not.toContain("<div");
});
