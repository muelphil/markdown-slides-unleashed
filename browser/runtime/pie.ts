/** Theme variables of Mermaid, by name */
export type ThemeVariables = Record<string, string | undefined>;

/** What a diagram can say about itself */
export interface DiagramConfig {
    renderer?: string;
    look?: string;
    fontFamily?: string;
    themeVariables?: ThemeVariables;
    pie?: { legendPosition?: string };
}

/** Top and bottom of something, or nothing */
type Extent = number[];

/**
 * Both renderers draw a pie of a fixed size, with a legend for small text.
 * Mermaid also ignores `fontSize`. This makes room for the text, and enlarges
 * the whole pie when the text gets too large for its slices.
 */
const PELE = { largest: 32, row: 26 };
const MERMAID = { largest: 52, row: 22, titleBottom: 25 };
/** Slices and legend have slightly smaller text than the title, as in Pele. */
const LABELS = 0.875;

/** Above the text of a diagram */
export const FRONT_MATTER = /^\s*---\r?\n[\s\S]*?\r?\n---/;

/** Is this the source of a pie, below its front matter and comments? */
export function isPie(source: string): boolean {
    const body = source.replace(FRONT_MATTER, "");
    return /^(?:\s|%%.*\r?\n)*pie\b/.test(body);
}

/** The size to draw with, and how much to enlarge the result. */
function fit(fontSize: number, largest: number) {
    const size = Math.min(fontSize, largest);
    return { size, scale: fontSize / size };
}

export const pelePie = {
    fontSize: (fontSize: number): number => fit(fontSize, PELE.largest).size,

    finish(svg: SVGSVGElement, fontSize: number, config: DiagramConfig): void {
        const { size, scale } = fit(fontSize, PELE.largest);
        const legend = [
            ...svg.querySelectorAll<SVGElement>(".pele-legend-item"),
        ];
        const extent = spreadLegend(
            legend,
            Math.round(size * LABELS),
            PELE.row,
            (item) => middleOf(item.querySelector("rect")),
            config,
        );
        resize(svg, extent, scale);
    },
};

export const mermaidPie = {
    /** Mermaid has one setting for each text of a pie. Those of the author win. */
    variables({ fontSize, ...variables }: ThemeVariables): ThemeVariables {
        const pixels = Number.parseFloat(fontSize);
        if (!pixels) return variables;
        const { size } = fit(pixels, MERMAID.largest);
        return {
            pieTitleTextSize: `${size}px`,
            pieSectionTextSize: `${size * LABELS}px`,
            pieLegendTextSize: `${size * LABELS}px`,
            ...variables,
            fontSize,
        };
    },

    finish(svg: SVGSVGElement, config: DiagramConfig): void {
        const variables = mermaidPie.variables(config.themeVariables ?? {});
        const pixels = Number.parseFloat(variables.fontSize);
        if (!pixels) return;
        const size = Number.parseFloat(variables.pieLegendTextSize);
        const legend = [...svg.querySelectorAll<SVGElement>(".legend")];
        for (const item of legend) {
            const text = item.querySelector("text");
            const y = middleOf(item.firstElementChild) + size * 0.35;
            text.setAttribute("y", String(y));
        }
        const [, center] = positionOf(svg.querySelector("g[transform]"));
        const extent = spreadLegend(
            legend,
            size,
            MERMAID.row,
            (item) =>
                center + positionOf(item)[1] + middleOf(item.firstElementChild),
            config,
        );
        if (svg.querySelector(".pieTitleText")?.textContent) {
            const title = Number.parseFloat(variables.pieTitleTextSize);
            extent.push(MERMAID.titleBottom - title);
        }
        resize(svg, extent, fit(pixels, MERMAID.largest).scale);
    },
};

function middleOf(rect: Element): number {
    return (
        Number(rect.getAttribute("y") ?? 0) +
        Number(rect.getAttribute("height")) / 2
    );
}

function positionOf(element: Element): number[] {
    return element
        .getAttribute("transform")
        .match(/-?[\d.]+/g)
        .map(Number);
}

/**
 * Give the rows of a legend the height of their text, and larger squares.
 * @returns the top and bottom of the legend
 */
function spreadLegend(
    items: SVGElement[],
    size: number,
    row: number,
    middle: (item: SVGElement) => number,
    config: DiagramConfig,
): Extent {
    if (items.length === 0) return [];
    const height = Math.max(row, size * 1.35);
    // The row that stays in place, so that the legend does not reach the pie.
    const places: Record<string, number> = { top: items.length - 1, bottom: 0 };
    const fixed =
        places[config.pie?.legendPosition ?? ""] ?? (items.length - 1) / 2;
    const rows = items.map((item, index) => {
        const offset = (index - fixed) * (height - row);
        item.style.translate = `0 ${offset}px`;
        const square = item.querySelector("rect");
        const width = Number(square.getAttribute("width"));
        // They grow into the space between the pie and the legend.
        square.classList.add("se-pie-square");
        square.style.scale = String(Math.max(1, (size * 0.6) / width));
        return middle(item) + offset;
    });
    return [Math.min(...rows) - height / 2, Math.max(...rows) + height / 2];
}

/** Show everything between the outermost of `extent`, at the given scale. */
function resize(svg: SVGSVGElement, extent: Extent, scale: number): void {
    const [x, y, width, height] = svg
        .getAttribute("viewBox")
        .split(/\s+/)
        .map(Number);
    const top = Math.min(y, ...extent);
    const bottom = Math.max(y + height, ...extent);
    svg.setAttribute("viewBox", `${x} ${top} ${width} ${bottom - top}`);
    svg.setAttribute("width", String(width * scale));
    svg.setAttribute("height", String((bottom - top) * scale));
    // Mermaid sets its own size on the element, which a class cannot change.
    svg.style.removeProperty("max-width");
    svg.style.removeProperty("height");
    svg.classList.add("se-pie");
}
