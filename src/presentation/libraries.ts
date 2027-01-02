/** What a page has to load besides Reveal. */
export interface Libraries {
    usesIcons: boolean;
    usesCode: boolean;
    usesMath: boolean;
    usesDiagrams: boolean;
    usesCharts: boolean;
}

/**
 * These libraries are most of what a page loads, and many decks need none of
 * them. In doubt, a page loads one too many.
 */
export function findLibraries(slides: string): Libraries {
    return {
        // Callouts have an icon.
        usesIcons: /\bfa-|\bfa[bsr]?\b|\bcallout\b/.test(slides),
        usesCode: /<pre|<code/.test(slides),
        usesMath: /\$|\\\(|\\\[/.test(slides),
        usesDiagrams: /mermaid/i.test(slides),
        usesCharts: /data-chart|\bChart\b/.test(slides),
    };
}

/** For scripts of users, which can use whatever a page had before. */
export const ALL_LIBRARIES: Libraries = {
    usesIcons: true,
    usesCode: true,
    usesMath: true,
    usesDiagrams: true,
    usesCharts: true,
};
