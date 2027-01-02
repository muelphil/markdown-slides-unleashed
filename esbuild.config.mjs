// Builds the plugin and the command line into `build`, or into `$OUTDIR`.
// `--watch` goes on after changes. The browser part has its own build.mjs.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { builtinModules } from "node:module";
import process from "node:process";
import esbuild from "esbuild";
import { sassPlugin } from "esbuild-sass-plugin";
import { packFiles } from "./packFiles.mjs";

const OUT = process.env.OUTDIR || "build";
const WATCH = process.argv.includes("--watch");
const NOTICE =
    "// Built from https://github.com/muelphil/markdown-slides-unleashed\n";

const common = {
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "es2022",
    outdir: OUT,
    minify: !WATCH,
    sourcemap: WATCH && "inline",
    logLevel: "info",
};

// Runs in Node, so nothing that Obsidian provides is left out.
const commandLine = {
    ...common,
    banner: { js: `#!/usr/bin/env node\n${NOTICE}` },
    entryPoints: { cli: "src/cli/main.ts" },
    external: builtinModules,
};

const plugin = {
    ...common,
    banner: { js: NOTICE },
    entryPoints: { main: "src/main.ts", styles: "src/scss/styles.scss" },
    external: [
        "obsidian",
        "electron",
        "moment",
        "@codemirror/*",
        ...builtinModules,
    ],
    plugins: [packFiles(OUT), sassPlugin()],
};

mkdirSync(OUT, { recursive: true });
copyFileSync("manifest.json", `${OUT}/manifest.json`);
// The plugin Hot Reload loads plugins with this file again after each build.
if (WATCH) writeFileSync(`${OUT}/.hotreload`, "");

// The plugin contains the command line, so that is built first.
for (const part of [commandLine, plugin]) {
    const context = await esbuild.context(part);
    await context.rebuild();
    if (WATCH) await context.watch();
    else await context.dispose();
}
