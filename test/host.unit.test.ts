import path from "node:path";
import { type App, FileSystemAdapter } from "obsidian";
import { ObsidianHost } from "../src/obsidian/host";
import { DEFAULT_SETTINGS } from "../src/settings";

const P = ".obsidian/plugins/slides-unleashed";

/** Where stylesheets and scripts are looked for, as paths in the vault. */
function foldersWith(assetsDirectory: string) {
    const adapter = Object.assign(new FileSystemAdapter(), {
        getBasePath: () => "V",
    });
    const vault = {
        adapter,
        configDir: ".obsidian",
        getFiles: (): unknown[] => [],
    };
    const host = new ObsidianHost({ vault } as unknown as App, {
        ...DEFAULT_SETTINGS,
        assetsDirectory,
    });
    const short = (folder: string) =>
        path.relative(host.vaultDirectory, folder).replaceAll("\\", "/");
    const { css, themes, highlight, scripts } = host.folders;
    return {
        css: css.map(short),
        themes: themes.map(short),
        highlight: highlight.map(short),
        scripts: scripts.map(short),
    };
}

it("looks in the assets of the vault before those of the plugin", () => {
    const own = foldersWith("My assets");
    const none = foldersWith("");
    expect(own).toEqual({
        css: ["My assets/css", ...none.css],
        themes: ["My assets/css", ...none.themes],
        highlight: ["My assets/css", ...none.highlight],
        scripts: ["My assets/js", ...none.scripts],
    });
});

it("knows the stylesheets that come with the plugin", () => {
    const { css, themes } = foldersWith("");
    expect(css).toEqual([`${P}/css`]);
    expect(themes).toEqual([`${P}/css`, `${P}/dist/theme`]);
});
