import { type Dict, isDict, toText } from "../../core/types";

/** Colors of the series, unless the deck or its theme has some. */
const COLORS = [
    "#4285f4",
    "#ea4335",
    "#fbbc05",
    "#34a853",
    "#8e5cd9",
    "#46bdc6",
    "#9aa0a6",
];
/** Each label has its own color, or a pie would be one circle. */
const BY_LABEL = /^(pie|doughnut|polarArea)$/;
const WITH_LINES = /^(line|radar)$/;
const LINE_OPTIONS = ["spanGaps", "tension"];

/**
 * A `chart` block for Chart.js. Null for one with mistakes, which then stays
 * visible as code.
 */
export function drawChart(
    source: string,
    parseYaml: (text: string) => unknown,
    chartColors: string[] = COLORS,
): string | null {
    const chart = read(source, parseYaml);
    if (typeof chart?.type !== "string" || !Array.isArray(chart.labels)) {
        return null;
    }
    const { type } = chart;
    const labels = chart.labels.map(String);
    const colors = withObsidianColors(chart, chartColors);
    const config = {
        data: { datasets: datasetsOf(chart, type, labels, colors), labels },
        options: {
            elements: { [type]: pick(chart, LINE_OPTIONS) },
            ...scalesOf(chart),
            ...legendOf(chart),
        },
    };
    const style = ["width", "height"]
        .map((name) => ({ name, size: sizeOf(chart[name]) }))
        .filter(({ size }) => size)
        .map(({ name, size }) => `max-${name}:${size}`)
        .join(";");
    // The text of a label must not end the comment.
    const json = JSON.stringify(config).replaceAll("-->", "--\\u003e");
    return `<canvas style="${style}" data-chart="${type}" >\n<!--\n${json}-->\n</canvas>`;
}

function read(
    source: string,
    parseYaml: (text: string) => unknown,
): Dict | null {
    try {
        // YAML has no tabs, but notes do.
        const chart = parseYaml(source.replaceAll("\t", "    "));
        return isDict(chart) ? chart : null;
    } catch {
        // The compiler reports it.
        return null;
    }
}

/** `300`, `300px` or `60%`. */
function sizeOf(value: unknown): string | null {
    const [, number, unit = "px"] =
        /^(\d+(?:\.\d+)?)(px|%)?$/.exec(toText(value).trim()) ?? [];
    return Number(number) ? `${number}${unit}` : null;
}

function datasetsOf(
    chart: Dict,
    type: string,
    labels: string[],
    colors: string[],
) {
    const colorOf = (index: number) => colors[index % colors.length];
    const byLabel = BY_LABEL.test(type) || chart.labelColors === true;
    const series = Array.isArray(chart.series)
        ? chart.series.filter(isDict)
        : [];
    // A radar is filled unless it says otherwise.
    const isRadar = type === "radar";
    const filled = chart.fill ?? (isRadar || undefined);
    return series.map(({ title, data, fill = filled, ...own }, index) => ({
        data: Array.isArray(data) ? (data as unknown[]) : [],
        label: typeof title === "string" ? title : JSON.stringify(title ?? ""),
        backgroundColor: byLabel
            ? labels.map((_, label) => colorOf(label))
            : // The other lines should shine through.
              `${colorOf(index)}${fill === true ? "40" : ""}`,
        // Without it, all lines are gray.
        ...(WITH_LINES.test(type) && { borderColor: colorOf(index) }),
        ...((isRadar || fill === true) && { fill: fill === true }),
        ...pick(own, LINE_OPTIONS),
    }));
}

function scalesOf(chart: Dict) {
    const x = pick(chart, ["stacked"]);
    const y = pick(chart, ["beginAtZero", "stacked"]);
    if (Object.keys(y).length === 0) return {};
    return { scales: { y, ...(Object.keys(x).length > 0 && { x }) } };
}

function legendOf({ legend, legendPosition }: Dict) {
    if (legend === undefined && legendPosition === undefined) return {};
    return {
        plugins: { legend: { display: legend, position: legendPosition } },
    };
}

/** `useThemeColors` takes the colors that a theme of Obsidian has for charts. */
function withObsidianColors(chart: Dict, colors: string[]): string[] {
    // The command line has no such theme.
    if (chart.useThemeColors !== true || typeof activeDocument === "undefined")
        return colors;
    const style = getComputedStyle(activeDocument.body);
    return Array.from(
        { length: Math.max(COLORS.length, colors.length) },
        (_, index) =>
            style.getPropertyValue(`--chart-color-${index + 1}`) ||
            colors[index],
    ).filter(Boolean);
}

function pick(chart: Dict, keys: string[]): Dict {
    return Object.fromEntries(
        keys
            .filter((key) => chart[key] !== undefined)
            .map((key) => [key, chart[key]]),
    );
}
