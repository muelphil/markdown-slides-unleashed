// Builds what browsers load into `build`. `--watch` goes on after changes.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
import { sassPlugin } from "esbuild-sass-plugin";
import { patchReveal } from "./patchReveal.mjs";

const OUT = "build";
const WATCH = process.argv.includes("--watch");
process.chdir(path.dirname(fileURLToPath(import.meta.url)));

/**
 * Files that stay as they are, besides the two of patchReveal.mjs. They are
 * part of the plugin and of every exported deck, so only what pages load.
 */
const FILES = {
    dist: ["reveal.js/dist/reset.css", "reveal.js/dist/reveal.css"],
    "dist/theme": [["reveal.js/dist/theme", /\.(css|woff2?)$|LICENSE$/]],
    "dist/fontawesome": ["@fortawesome/fontawesome-free/js/all.min.js"],
    "plugin/zoom": ["reveal.js/plugin/zoom/zoom.js"],
    "plugin/math": ["reveal.js/plugin/math/math.js"],
    "plugin/math/katex/dist": ["katex/dist/katex.min.css", "katex/dist/katex.min.js", ["katex/dist/fonts", /\.woff2$/, "fonts"]],
    "plugin/math/katex/dist/contrib": ["katex/dist/contrib/auto-render.min.js", "katex/dist/contrib/mhchem.min.js"],
    "plugin/math/mathjax": ["mathjax/tex-chtml.js", "mathjax/LICENSE", ["mathjax/input/tex/extensions", /./, "input/tex/extensions"]],
    "plugin/highlight": ["reveal.js/plugin/highlight/highlight.js", ["reveal.js/plugin/highlight", /\.css$/], "highlight.js/styles/vs2015.css"],
    "plugin/chart": ["chart.js/dist/chart.umd.js"],
    "plugin/mermaid": ["reveal.js-mermaid-plugin/plugin/mermaid/mermaid.js"],
    "plugin/pele": ["pele/dist/pele.global.js", "pele/LICENSE"],
};

function copyFiles() {
    for (const [folder, sources] of Object.entries(FILES)) {
        for (const source of sources) {
            if (typeof source === "string") {
                cpSync(`node_modules/${source}`, `${OUT}/${folder}/${path.basename(source)}`);
                continue;
            }
            const [from, wanted, to = ""] = source;
            cpSync(`node_modules/${from}`, path.join(OUT, folder, to), {
                recursive: true,
                // pnpm has links in place of folders.
                dereference: true,
                filter: (file) => !path.extname(file) && !/LICENSE$/.test(file) ? true : wanted.test(file),
            });
        }
    }
    cpSync("highlight", `${OUT}/plugin/highlight`, { recursive: true });
    cpSync("phone.html", `${OUT}/plugin/phone.html`);
}

/** Loaded with a plain script tag, so names inside must not become globals. */
const scripts = {
    entryPoints: { "plugin/runtime": "runtime/index.ts", "plugin/grid-editor": "grid-editor.ts" },
    format: "iife",
};
const styles = {
    entryPoints: { "css/slides-unleashed": "styles/main.scss" },
    plugins: [sassPlugin()],
};

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
copyFiles();
patchReveal(OUT);
for (const part of [scripts, styles]) {
    const context = await esbuild.context({
        ...part,
        bundle: true,
        outdir: OUT,
        target: "es2022",
        minify: !WATCH,
        sourcemap: WATCH && "inline",
        logLevel: "warning",
    });
    await context.rebuild();
    if (WATCH) await context.watch();
    else await context.dispose();
}
