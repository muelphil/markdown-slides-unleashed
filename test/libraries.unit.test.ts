import { toHtml } from "../src/markdown/html";
import { findLibraries } from "../src/presentation/libraries";
import { engine, slideOptions } from "./slides";

const render = (slides: string) => {
    const options = slideOptions({ enableDrop: false });
    return engine()
        .render(slides, options)
        .map(({ text }) => toHtml(text))
        .join("\n");
};
const used = (slides: string) =>
    Object.entries(findLibraries(render(slides)))
        .filter(([, isUsed]) => isUsed)
        .map(([name]) => name.slice("uses".length));

test("plain text needs no library", () => {
    expect(
        used("## Title\n\n- One\n- **Two**\n\n![](https://example.com/a.png)"),
    ).toEqual([]);
});

test.each([
    ["![](fas fa-car)", "Icons"],
    ['<i class="fa-solid fa-car"></i>', "Icons"],
    ["> [!warning] Careful", "Icons"],
    ["```js\n1\n```", "Code"],
    ["Text\n\n    indented", "Code"],
    ["<pre><code>x</code></pre>", "Code"],
    ["Energy $E = mc^2$", "Math"],
    ["<div>\\[ x \\]</div>", "Math"],
    ['<canvas data-chart="bar"></canvas>', "Charts"],
])("%s", (slides, library) => {
    expect(used(slides)).toContain(library);
});

test("icons in diagrams count, too", () => {
    const found = used("```mermaid\ngraph TD\nA[fa:fa-car Car]\n```");
    expect(found).toContain("Diagrams");
    expect(found).toContain("Icons");
});
