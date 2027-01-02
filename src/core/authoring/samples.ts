import type { CompiledDeck } from "../compile";
import { withoutTags } from "../expression/filters";
import type { ComponentDefinition } from "../resources/components";
import type { Theme } from "../resources/theme";
import { toText } from "../types";

export type SampleKind = "templates" | "components";

/** Slides that show what templates or components look like. */
export interface Samples {
    /** Of the first slides, in this order. Others only fill lists. */
    names: string[];
    markdown: string;
}

/** What is on a slide of a template that every theme has. */
const CONTENT: Record<string, string> = {
    title: "",
    section: "## Section",
    toc: "",
    statement: "Statement",
    references: "### References",
};
/** In the order in which a talk has them. */
const ORDER = ["title", "toc", "section", "default", "wide", "statement"];
/** For tables of contents, which would have one line otherwise. */
const MORE = [
    "## Second section\n\n### Topic",
    "## Third section\n\n### Topic",
];
const PROPERTIES = {
    title: "Title",
    subtitle: "Subtitle",
    author: "Author",
    date: "Date",
};

/** One slide for each template, or for each component that has a look. */
export function samplesOf(
    deck: CompiledDeck,
    theme: Theme,
    kind: SampleKind,
): Samples {
    const slides =
        kind === "templates"
            ? templateSlides(deck, theme)
            : componentSlides(deck, theme);
    const properties = {
        theme: theme.id,
        ...PROPERTIES,
        splitAtHeadings: false,
    };
    const head = Object.entries(properties)
        .map(([name, value]) => `${name}: ${JSON.stringify(value)}`)
        .join("\n");
    return {
        names: slides.map(([name]) => name),
        markdown: `---\n${head}\n---\n${[
            ...slides.map(([, text]) => text),
            ...MORE,
        ].join("\n\n---\n\n")}\n`,
    };
}

/** Whether the picture of a component would show something. */
export function hasLook(component: ComponentDefinition): boolean {
    return (
        component.example !== "" &&
        (component.example !== null ||
            component.slots.length > 0 ||
            shownProps(component).length > 0)
    );
}

function templateSlides(deck: CompiledDeck, theme: Theme): [string, string][] {
    const place = (name: string) =>
        ORDER.includes(name) ? ORDER.indexOf(name) : ORDER.length;
    return deck.themes
        .list(theme, "templates")
        .sort((a, b) => place(a.name) - place(b.name))
        .map(({ name, properties }) => {
            const named = deck.themes
                .slots(theme, name)
                .filter((slot) => slot !== "content" && slot !== "default");
            const own = properties.example;
            const content =
                own === undefined
                    ? (CONTENT[name] ?? `### Title\n\n${box("content", 400)}`)
                    : toText(own);
            return [
                name,
                `<!--slide template="${name}"-->\n\n${content}\n\n${slots(named, name === "statement")}`,
            ];
        });
}

function componentSlides(deck: CompiledDeck, theme: Theme): [string, string][] {
    return deck.components
        .all(theme)
        .filter(hasLook)
        .map((component) => [
            component.name,
            // The first slide would be a title slide otherwise.
            `<!--slide template="default" clear=h1-->\n\n### ${component.name}\n\n${component.example ?? call(component)}`,
        ]);
}

/** The component, with the names of its parts as their content. */
function call(component: ComponentDefinition): string {
    const { name } = component;
    const args = shownProps(component)
        .map((prop) => ` ${prop}="${prop}"`)
        .join("");
    if (component.slots.length === 0) return `<!--${name}${args}-->`;
    const named = component.slots.filter((slot) => slot !== "default");
    const height = named.length > 3 ? 190 : 400;
    const content =
        named.length < component.slots.length ? box("content", height) : "";
    return `<!--${name}${args}-->\n\n${content}\n\n${slots(named, false, height)}\n\n<!--${name}-end-->`;
}

function slots(names: string[], isText: boolean, height = 400): string {
    if (names.length === 0) return "";
    const parts = names.map((name) => {
        const small = isText || /caption|title|label|source/.test(name);
        return `<!--slot ${name}-->\n\n${small ? name : box(name, height)}\n`;
    });
    return `${parts.join("\n")}\n<!--slotend-->`;
}

/** Props that are text on the slide and have no value of their own. */
function shownProps({ props, body, slots }: ComponentDefinition): string[] {
    const text = withoutTags(body.replace(/="[^"]*"/g, ""));
    return Object.entries(props)
        .filter(
            ([name, prop]) =>
                !toText(prop.default) &&
                prop.values.length === 0 &&
                !slots.includes(name) &&
                new RegExp(`\\{\\{[^}]*\\bprops\\.${name}\\b`).test(text),
        )
        .map(([name]) => name);
}

function box(name: string, height: number): string {
    return `<div style="box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 100%; min-width: 200px; height: ${height}px; border: 4px dashed; border-radius: 14px; font-size: 44px; opacity: 0.6">${name}</div>`;
}
