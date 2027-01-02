import { protectCode } from "../src/markdown/code";
import { toHtml } from "../src/markdown/html";

const html = (markdown: string) => toHtml(protectCode(markdown));

describe("code", () => {
    test.each([
        ["js", 'class="js"'],
        ["python [1-2|4-6|8]", 'data-line-numbers="1-2|4-6|8" class="python"'],
        ["js []", 'data-line-numbers="" class="js"'],
        [
            "js [25: 1,4-8]",
            'data-line-numbers="1,4-8" data-ln-start-from="25" class="js"',
        ],
        ['js {title="a"}', 'class="js"'],
        ["", 'class=""'],
    ])("in %s", (info, attributes) => {
        expect(html(`\`\`\`${info}\nlist[1] < 2\n\`\`\``)).toBe(
            `<pre><code ${attributes}>list[1] &lt; 2\n</code></pre>\n`,
        );
    });

    test("needs no empty line around it", () => {
        expect(html("Before\n```js\n1\n```\nAfter")).toMatch(
            /<p>Before<\/p>\s*<pre>[\s\S]*<\/pre>\s*<p>After<\/p>/,
        );
    });

    test("in a list and in a quote", () => {
        expect(html("- One\n\n    ```js\n    1\n    ```")).toMatch(
            /<li>[\s\S]*<code class="js">1\n<\/code>[\s\S]*<\/li>/,
        );
        expect(html("> ```js\n> 1\n> ```")).toMatch(
            /<blockquote>\s*<pre><code class="js">1\n/,
        );
    });

    test("of a diagram is for the browser", () => {
        expect(html("```mermaid\nA --> B<br>\n```")).toBe(
            '<div class="mermaid">\nA --&gt; B&lt;br&gt;\n</div>\n',
        );
    });
});

describe("callouts", () => {
    test("have a title, a color and an icon", () => {
        const text = html("> [!Warning] Take *care*\n> Text\n>\n> - One");
        expect(text).toContain('class="callout callout-color5"');
        expect(text).toContain('data-type="Warning"');
        expect(text).toContain("fa-exclamation-triangle");
        expect(text).toContain("Take <em>care</em></div>");
        expect(text).toMatch(/callout-content"><p>Text<\/p>\s*<ul>/);
    });

    test("are named after their type", () => {
        expect(html("> [!FAQ]-\n> Text")).toContain(">Faq</div>");
        expect(html("> [!mine]")).toContain("callout-color-default");
        expect(html("> [!mine]")).not.toContain("callout-content");
    });

    test("can be in each other and in lists", () => {
        const text = html("> [!tip]\n> > [!bug] Inner\n\n- > [!info] Listed");
        expect(text.match(/class="callout /g)).toHaveLength(3);
        expect(text).not.toContain("blockquote");
    });

    test("other quotes stay", () => {
        expect(html("> Just text")).toContain("<blockquote>");
    });
});

test("links can name their address below", () => {
    expect(html("[A][a]\n\n[a]: https://example.com")).toContain(
        '<a href="https://example.com">A</a>',
    );
});
