/** The Markdown plugin of reveal.js, which has no types, and the part used. */
declare module "reveal.js/plugin/markdown/markdown" {
    export type Options = Record<string, unknown>;

    export type Token =
        | { type: "code"; raw: string; text: string; lang?: string }
        | { type: "html"; raw: string; text: string; pre: boolean }
        | { type: "list"; raw: string; items: { tokens: Token[] }[] }
        | { type: "blockquote"; raw: string; tokens: Token[] }
        | { type: "paragraph"; raw: string; text: string };

    interface Marked {
        defaults: Options;
        /** The list also has the addresses of links by name. */
        lexer(markdown: string, options?: Options): Token[];
        parser(tokens: Token[], options?: Options): string;
        parse(markdown: string, options?: Options): string;
        parseInline(markdown: string): string;
    }

    const plugin: () => { marked: Marked };
    export default plugin;
}
