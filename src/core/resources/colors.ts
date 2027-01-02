import { type Dict, isDict, toText } from "../types";
import type { Theme } from "./theme";

/** The colors of a theme that all others are calculated from. */
export const MAIN_COLORS = ["primary", "secondary"] as const;

export type MainColor = (typeof MAIN_COLORS)[number];
export type MainColors = Partial<Record<MainColor, string>>;

/** What a theme uses unless a deck sets its own. */
export function mainColors(theme: Theme | null): MainColors {
    const vars = theme?.manifest.vars ?? {};
    return Object.fromEntries(
        MAIN_COLORS.map((name) => [name, toText(vars[name])]).filter(
            ([, value]) => value !== "" && !value.includes("{{"),
        ),
    ) as MainColors;
}

/**
 * Properties of a deck after changing its theme. The colors are written out, so
 * that they can be seen and changed: those of the new theme after a reset, and
 * otherwise those that the deck has now.
 */
export function switchTheme(
    properties: Dict,
    from: Theme | null,
    to: Theme,
    reset: boolean,
): Dict {
    const own = isDict(properties.vars) ? properties.vars : {};
    const result: Dict = { theme: to.name };
    if (reset) {
        const after = mainColors(to);
        for (const name of MAIN_COLORS) result[name] = after[name];
        // They would win over the ones above.
        const { primary, secondary, ...vars } = own;
        if (primary !== undefined || secondary !== undefined) {
            result.vars = Object.keys(vars).length > 0 ? vars : undefined;
        }
        return result;
    }
    const before = mainColors(from);
    for (const name of MAIN_COLORS) {
        if (name in own || toText(properties[name])) continue;
        if (before[name]) result[name] = before[name];
    }
    return result;
}
