import { type App, FileSystemAdapter } from "obsidian";
import { ObsidianHost } from "../src/obsidian/host";
import { DEFAULT_SETTINGS } from "../src/settings";

/** Where stylesheets and scripts are looked for, with `V` for the vault. */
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
        folder
            .replace(host.pluginDirectory, "P/")
            .replace(host.vaultDirectory, "V")
            .replaceAll("\\", "/");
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
        css: ["V/My assets/css", ...none.css],
        themes: ["V/My assets/css", ...none.themes],
        highlight: ["V/My assets/css", ...none.highlight],
        scripts: ["V/My assets/js", ...none.scripts],
    });
});

it("knows the stylesheets that come with the plugin", () => {
    const { css, themes } = foldersWith("");
    expect(css).toEqual(["P/css"]);
    expect(themes).toEqual(["P/css", "P/dist/theme"]);
});
