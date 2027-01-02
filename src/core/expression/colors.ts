import Color from "color";
import { toText } from "../types";
import type { Filter, Filters } from "./evaluate";

const INK = "#1a1a1a";
const PAPER = "#ffffff";
/** Below this, white text on a color is hard to read. */
const LARGE_TEXT = 3;
const MANY = 1000;

/** Shades of a color, to derive a theme from its main ones. */
export const COLOR_FILTERS: Filters = {
    /** `mix("#fff", 80)` is 20% of the color and 80% white. */
    mix: remember((value, other, percent = 50) => mix(value, other, percent)),
    darken: remember((value, percent = 20) => mix(value, "#000", percent)),
    lighten: remember((value, percent = 20) => mix(value, "#fff", percent)),
    /** Text color for this background. */
    contrast: remember((value, light = PAPER, dark = INK) => {
        const color = read(value);
        return color.contrast(read(light)) >= LARGE_TEXT ? light : dark;
    }),
    /** As close to the color as it can be read as text on a background. */
    readable: remember((value, background = PAPER, ratio = 4.5) => {
        const color = read(value);
        const behind = read(background);
        const target = Color(
            behind.contrast(Color("#fff")) > behind.contrast(Color("#000"))
                ? "#fff"
                : "#000",
        );
        for (let step = 0; step < 1; step += 0.05) {
            const candidate = color.mix(target, step);
            if (candidate.contrast(behind) >= Number(ratio)) {
                return hex(candidate);
            }
        }
        return hex(target);
    }),
};

/** Themes ask for the same few colors on every slide. */
function remember(filter: Filter): Filter {
    const results = new Map<string, unknown>();
    return (...values) => {
        const key = JSON.stringify(values);
        if (!results.has(key)) {
            const result = filter(...values);
            if (results.size >= MANY) results.clear();
            results.set(key, result);
        }
        return results.get(key);
    };
}

function mix(value: unknown, other: unknown, percent: unknown): string {
    const share = Math.min(100, Math.max(0, Number(percent))) / 100;
    return hex(read(value).mix(read(other), share || 0));
}

function read(value: unknown): Color {
    try {
        return Color(toText(value).trim());
    } catch {
        throw new Error(`"${toText(value)}" is not a color`);
    }
}

function hex(color: Color): string {
    return color.alpha() < 1 ? color.rgb().string() : color.hex().toLowerCase();
}

/** Class that gives text on this color a color to read it. */
export const backgroundClass = remember((value) => {
    try {
        return Color(toText(value)).isLight()
            ? "has-light-background"
            : "has-dark-background";
    } catch {
        // A picture, a gradient or a CSS variable
        return null;
    }
}) as (value: unknown) => string | null;
