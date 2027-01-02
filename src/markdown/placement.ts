import { type Attributes, take } from "./attributes";

/** Size of the slide, in pixels. */
export interface Size {
    width: number;
    height: number;
}

interface Box {
    left: number;
    top: number;
    height: number;
    width: number;
}

const NUMBER = /(-?)(\d*\.?\d+)(px)?/g;

/** Turn `drag` and `drop` into a place. Percent, unless it is `absolute`. */
export function placeStyles(
    { others }: Attributes,
    size: Size,
): string[] | null {
    if (!others.has("drag") && !others.has("drop")) return null;
    const isAbsolute = others.get("absolute") === "true";
    const box = boxOf(take(others, "drag"), take(others, "drop"), size);
    const length = (value: number, whole: number) =>
        isAbsolute ? `${round((value / 100) * whole)}px` : `${round(value)}%`;
    const height = length(box.height, size.height);
    return [
        "position: absolute",
        `left: ${length(box.left, size.width)}`,
        `top: ${length(box.top, size.height)}`,
        `height: ${height}`,
        `width: ${length(box.width, size.width)}`,
        ...(isAbsolute ? [`min-height: ${height}`] : []),
    ];
}

const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** In percent of the slide. Without a size, half of it, from top to bottom. */
function boxOf(drag: string, drop: string, size: Size): Box {
    const [width, height] = numbersOf(drag, size);
    const [x, y] = numbersOf(drop, size);
    const box = { width: width?.value ?? 50, height: height?.value ?? 100 };
    const isNamed = x === undefined;
    return {
        ...box,
        left: isNamed
            ? named(drop, "left", "right", box.width)
            : fromEdge(x, box.width),
        top: isNamed
            ? named(drop, "top", "bottom", box.height)
            : fromEdge(y ?? { value: 0, isFar: false }, box.height),
    };
}

interface Distance {
    value: number;
    /** From the right or the bottom. */
    isFar: boolean;
}

/** `20 30`, `20x30`, `20, 30` and `200px -10px`. */
function numbersOf(source: string, size: Size): Distance[] {
    return [...source.matchAll(NUMBER)].map(([, sign, number, unit], index) => {
        const whole = index === 0 ? size.width : size.height;
        return {
            value: unit ? (Number(number) / whole) * 100 : Number(number),
            isFar: sign === "-",
        };
    });
}

function fromEdge({ value, isFar }: Distance, length: number): number {
    return isFar ? 100 - length - value : value;
}

function named(name: string, start: string, end: string, length: number) {
    if (name.includes(start)) return 0;
    return name.includes(end) ? 100 - length : (100 - length) / 2;
}

/** Arrange what is in a grid, by `flow`, `align` and `justify-content`. */
export function arrangeStyles(
    { classes, others }: Attributes,
    isCentered: boolean,
): string[] {
    const isRow = take(others, "flow") === "row";
    const align = take(others, "align");
    const justify = take(others, "justify-content");
    const flow = isRow ? "row" : "column";
    if (align === "stretch") classes.push(`stretch-${flow}`);
    if (isRow) classes.push("flex-even");
    if (align) others.set("align", sideOf(align));

    const [across, along] = isRow
        ? [edge(align, "top", "bottom"), null]
        : [edge(align, "left", "right"), edge(align, "top", "bottom")];
    const spread = align === "" || align === "center" ? "center" : EVENLY;
    const content = isCentered || align ? "center" : "start";
    return [
        "display: flex",
        `flex-direction: ${flow}`,
        `align-items: ${across ?? content}`,
        `justify-content: ${justify || (along ?? spread)}`,
    ];
}

const EVENLY = "space-evenly";

function edge(align: string, start: string, end: string): string | null {
    if (align.includes(start)) return "flex-start";
    return align.includes(end) ? "flex-end" : null;
}

/** HTML knows only sides, not corners. */
function sideOf(align: string): string {
    if (/^(block|justify)$/.test(align)) return "justify";
    return /left|right/.exec(align)?.[0] ?? align;
}
