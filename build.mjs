// Builds everything from a fresh clone: the browser part, then the plugin.
// Obsidian's review and the workflows run this as `pnpm run build`.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

const BROWSER = "browser";
const run = (command, cwd = ".") =>
    execSync(command, { cwd, stdio: "inherit" });

if (!existsSync(`${BROWSER}/node_modules`))
    run("pnpm install --frozen-lockfile", BROWSER);
run("node build.mjs", BROWSER);
run("node esbuild.config.mjs");
