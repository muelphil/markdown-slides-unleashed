import type { Libraries } from "./libraries";

/** One `<section>`, or several below each other. */
export type SlideGroup = string[];

export interface Behavior {
    /** What `SlidesUnleashed.use` gets, besides the code. */
    settings: Record<string, unknown>;
    /** JavaScript of a function. */
    setup: string;
}

/** Everything that a page is made of. Addresses are ready to use. */
export interface PageContent {
    title: string;
    /** Start of links to files of the plugin. */
    base: string;
    slides: SlideGroup[];
    /** Stylesheets of the theme, and highlighting between the two. */
    firstStyle: { address: string } | { css: string };
    highlight: string;
    themeStyles: string[];
    stylesheets: string[];
    css: string;
    scripts: string[];
    libraries: Libraries;
    mathEngine: "katex" | "mathjax";
    editMode: boolean;
    behaviors: Behavior[];
    /** Options for reveal.js, and what the browser part needs to know. */
    options: Record<string, unknown>;
}

/** How a page says that it is an export, which another one may replace. */
export const SIGNATURE = "created with Slides Unleashed";

export function renderPage(page: PageContent): string {
    const { title, slides, css, behaviors, options } = page;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${escapeHtml(title)}</title>
${styles(page).join("\n")}
${icons(page)}
<style id="slides-unleashed-values">${css}</style>
</head>
<body>
<div class="reveal"><div class="slides">
${slides.map(renderGroup).join("\n")}
</div></div>
${scripts(page)
    .map((address) => `<script src="${address}"></script>`)
    .join("\n")}
<script>
${behaviors
    .map(
        ({ settings, setup }) =>
            `SlidesUnleashed.use({ ...${toJson(settings)}, setup: ${setup} });\n`,
    )
    .join("")}SlidesUnleashed.start(${toJson(options)});
</script>
<!-- ${SIGNATURE} -->
</body>
</html>
`;
}

function styles({
    base,
    firstStyle,
    highlight,
    themeStyles,
    stylesheets,
    libraries,
}: PageContent): string[] {
    const link = (address: string) =>
        `<link rel="stylesheet" href="${escapeHtml(address)}">`;
    const own = (css: string) => `<style>${css}</style>`;
    return [
        link(`${base}dist/reset.css`),
        link(`${base}dist/reveal.css`),
        link(`${base}css/slides-unleashed.css`),
        "css" in firstStyle ? own(firstStyle.css) : link(firstStyle.address),
        ...(libraries.usesCode ? [link(highlight)] : []),
        ...themeStyles.map(own),
        ...stylesheets.map(link),
    ];
}

/** The largest script by far. The slides do not wait for it. */
function icons({ base, libraries }: PageContent): string {
    return libraries.usesIcons
        ? `<script defer src="${base}dist/fontawesome/all.min.js"></script>`
        : "";
}

function scripts({
    base,
    scripts,
    libraries,
    editMode,
}: PageContent): string[] {
    const { usesCode, usesMath, usesDiagrams, usesCharts } = libraries;
    const needed: [boolean, string][] = [
        [true, "dist/reveal.js"],
        [editMode, "plugin/grid-editor.js"],
        [usesCode, "plugin/highlight/highlight.js"],
        [true, "plugin/zoom/zoom.js"],
        [usesMath, "plugin/math/math.js"],
        [usesDiagrams, "plugin/pele/pele.global.js"],
        [usesCharts, "plugin/chart/chart.umd.js"],
        [usesCharts, "plugin/chart/plugin.js"],
        [true, "plugin/runtime.js"],
    ];
    return [
        ...needed
            .filter(([isNeeded]) => isNeeded)
            .map(([, file]) => base + file),
        ...scripts.map(escapeHtml),
    ];
}

/**
 * Within a script, a slide can have tags that are not closed, without an effect
 * on the others. The browser part puts it into its section.
 */
function renderGroup(slides: SlideGroup): string {
    const sections = slides.map(
        (slide) =>
            `<section data-slide><script type="text/template">${hideTags(slide)}</script></section>`,
    );
    return slides.length === 1
        ? sections[0]
        : `<section>\n${sections.join("\n")}\n</section>`;
}

/** These would end the script, or make the browser look for another end. */
function hideTags(html: string): string {
    return html.replace(/<(?=!--|\/?script)/gi, "<\\");
}

/** JSON that cannot end the surrounding script element. */
function toJson(value: unknown): string {
    return JSON.stringify(value ?? null).replace(/</g, "\\u003c");
}

function escapeHtml(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll('"', "&quot;");
}
