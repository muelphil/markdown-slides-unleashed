import { backgroundClass } from "../core/expression/colors";

/** Attributes of an element, with classes and styles as lists. */
export interface Attributes {
    styles: string[];
    classes: string[];
    others: Map<string, string>;
}

const ATTRIBUTE =
    /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
/** Semicolons in brackets and quotes do not end a style. */
const STYLE = /(?:\([^)]*\)|"[^"]*"|'[^']*'|[^;])+/g;
const ENTITIES: Record<string, string> = {
    "&quot;": '"',
    "&#39;": "'",
    "&lt;": "<",
    "&gt;": ">",
    "&amp;": "&",
};

/** `a="1" b='2' c`. A name without a value is `true`. */
export function parseAttributes(source: string): Attributes {
    const others = new Map<string, string>();
    for (const [, name, double, single, bare] of source.matchAll(ATTRIBUTE)) {
        others.set(name, decode(double ?? single ?? bare ?? "true"));
    }
    return {
        styles: splitStyles(take(others, "style")),
        classes: take(others, "class").split(/\s+/).filter(Boolean),
        others,
    };
}

export function take(others: Map<string, string>, name: string): string {
    const value = others.get(name) ?? "";
    others.delete(name);
    return value;
}

/** `color:red;top: 0;` is `["color: red", "top: 0"]`. */
function splitStyles(source: string): string[] {
    return (source.match(STYLE) ?? [])
        .map((style) => style.trim().replace(/^([\w-]+)\s*:\s*/, "$1: "))
        .filter(Boolean);
}

export function styleAttribute({ styles }: Attributes): string {
    // Padding and border both need `box-sizing`.
    return attribute("style", [...new Set(styles)].join("; "));
}

export function classAttribute({ classes }: Attributes): string {
    return attribute("class", [...new Set(classes)].join(" "));
}

export function otherAttributes({ others }: Attributes): string[] {
    return [...others].map(([name, value]) => attribute(name, value));
}

export function attribute(name: string, value: string): string {
    const escaped = value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    return `${name}="${escaped}"`;
}

/** Without empty classes and styles. */
export function attributeText(attributes: Attributes): string {
    return [
        attributes.styles.length > 0 && styleAttribute(attributes),
        attributes.classes.length > 0 && classAttribute(attributes),
        ...otherAttributes(attributes),
    ]
        .filter(Boolean)
        .join(" ");
}

/** What is on the outside comes first, and wins where there can be one. */
export function mergeAttributes(
    outer: Attributes,
    inner: Attributes,
): Attributes {
    return {
        styles: [...outer.styles, ...inner.styles],
        classes: [...outer.classes, ...inner.classes],
        others: new Map([...outer.others, ...inner.others]),
    };
}

/** Styles with a short name, and what belongs to them. */
const STYLES: [string, (value: string) => string[]][] = [
    ["pad", (value) => [`padding: ${value}`, "box-sizing: border-box"]],
    ["opacity", (value) => [`opacity: ${value}`]],
    ["color", (value) => [`color: ${value}`]],
    ["border", (value) => [`border: ${value}`, "box-sizing: border-box"]],
    ["filter", (value) => [`filter: ${value}`]],
    ["rotate", (value) => [`transform: rotate(${degrees(value)})`]],
];
const SELF: Record<string, string> = {
    left: "start",
    right: "end",
    center: "center",
    stretch: "stretch",
};

/** Write out `bg`, `pad`, `animate` and the like. */
export function expandShorthands(
    attributes: Attributes,
    target: "element" | "slide" | "grid",
): void {
    const { styles, classes, others } = attributes;
    expandBackground(attributes, target);
    for (const [name, write] of STYLES) {
        if (others.has(name)) styles.push(...write(take(others, name)));
    }
    if (target !== "grid" && others.has("align")) {
        const side = SELF[take(others, "align")];
        if (side) styles.push(`align-self: ${side}`);
    }
    classes.push(...take(others, "animate").split(/\s+/).filter(Boolean));
    if (others.has("frag")) {
        const index = take(others, "frag");
        classes.push("fragment");
        // Without a number, it follows the one before it.
        if (index !== "true") others.set("data-fragment-index", index);
    }
}

function expandBackground(
    { styles, classes, others }: Attributes,
    target: "element" | "slide" | "grid",
): void {
    if (!others.has("bg")) return;
    const value = take(others, "bg");
    const ink = backgroundClass(value);
    if (ink && !classes.some((name) => /^has-\w+-background$/.test(name))) {
        classes.push(ink);
    }
    if (target === "slide") {
        const name = `data-background-${ink ? "color" : kindOf(value)}`;
        if (!others.has(name)) others.set(name, value);
    } else {
        styles.push(`background${ink ? "-color" : ""}: ${value}`);
    }
}

/** What reveal.js calls a background that is not a known color. */
function kindOf(value: string): string {
    if (/gradient\(/.test(value)) return "gradient";
    return /^(?!url)[\w-]+\(/.test(value) ? "color" : "image";
}

function degrees(value: string): string {
    return /^-?[\d.]+$/.test(value) ? `${value}deg` : value;
}

function decode(value: string): string {
    return value.replace(
        /&(?:quot|#39|lt|gt|amp);/g,
        (entity) => ENTITIES[entity],
    );
}
