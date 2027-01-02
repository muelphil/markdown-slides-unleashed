import { defineConfig } from "vitepress";
import { argumentTables } from "./arguments.mjs";
import { themeGallery } from "./gallery.mjs";
import { liveSlides } from "./slides.mjs";

const REPO = "https://github.com/muelphil/markdown-slides-unleashed";
const base = "/markdown-slides-unleashed/";
const slides = liveSlides({ base, dev: !["build", "preview"].some((name) => process.argv.includes(name)) });

const page = (text, link) => ({ text, link });

export default defineConfig({
    base,
    title: "Markdown Slides Unleashed",
    description: "Write presentations in Markdown, in Obsidian or on the command line",
    lang: "en",
    head: [["link", { rel: "icon", type: "image/svg+xml", href: `${base}icon.svg` }]],
    cleanUrls: true,
    srcExclude: ["vault/**"],
    markdown: { config: slides.markdown },
    vite: {
        plugins: [argumentTables, themeGallery],
        // Pictures of the themes are outside of the docs.
        server: { fs: { allow: [".."] } },
    },
    buildEnd: ({ outDir }) => slides.build(outDir),
    // The tour is made after the pages.
    ignoreDeadLinks: [/\/tour\//],
    themeConfig: {
        logo: { light: "/logo.svg", dark: "/logo-dark.svg" },
        nav: [
            { ...page("Documentation", "/guide/getting-started"), activeMatch: "/(guide|extend)/" },
            { ...page("Cheat Sheet", "/reference/commands"), activeMatch: "/reference/" },
            page("Example Deck", "/example"),
        ],
        sidebar: [
            {
                text: "Start",
                items: [
                    page("Getting started", "/guide/getting-started"),
                    page("Example deck", "/example"),
                ],
            },
            {
                text: "Write",
                items: [
                    page("Slides", "/guide/slides"),
                    page("Text, media and code", "/guide/content"),
                    page("Layout", "/guide/layout"),
                    page("Diagrams and charts", "/guide/diagrams"),
                    page("Citations and footnotes", "/guide/references"),
                    page("Values and logic", "/guide/values"),
                    page("Motion and backgrounds", "/guide/motion"),
                    page("Themes", "/guide/themes"),
                ],
            },
            {
                text: "Present",
                items: [
                    page("Presenting", "/guide/presenting"),
                    page("Export and share", "/guide/sharing"),
                    page("Publish on GitHub", "/guide/github"),
                ],
            },
            {
                text: "Extend",
                items: [
                    page("Make a theme", "/extend/themes"),
                    page("Make a component", "/extend/components"),
                    page("Extensions", "/extend/extensions"),
                    page("Skills for AI agents", "/extend/skills"),
                ],
            },
            {
                text: "Cheat Sheet",
                items: [
                    page("Commands", "/reference/commands"),
                    page("Built-in components", "/reference/components"),
                    page("Tags and annotations", "/reference/tags"),
                    page("Values and filters", "/reference/values"),
                    page("Deck properties", "/reference/properties"),
                    page("Settings", "/reference/settings"),
                    page("Command line", "/reference/cli"),
                ],
            },
        ],
        search: { provider: "local" },
        outline: [2, 3],
        socialLinks: [{ icon: "github", link: REPO }],
        editLink: { pattern: `${REPO}/edit/main/docs/:path`, text: "Edit this page" },
        footer: {
            message: "MIT licensed.",
        },
    },
});
