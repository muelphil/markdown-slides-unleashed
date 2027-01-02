import path from "node:path";
import { FileSystemAdapter } from "obsidian";
import { ObsidianHost } from "../src/obsidian/host";
import { DEFAULT_SETTINGS, type Settings } from "../src/settings";

function fakeApp(vaultBasePath: string) {
    const adapter = new FileSystemAdapter();
    adapter.getBasePath = () => vaultBasePath;

    return {
        vault: {
            adapter,
            configDir: ".obsidian",
            getFiles: (): unknown[] => [],
        },
    } as unknown as import("obsidian").App;
}

function buildUtils(settings: Partial<Settings> = {}) {
    const app = fakeApp(path.join("vaultRoot"));
    const merged = Object.assign({}, DEFAULT_SETTINGS, settings);
    return new ObsidianHost(app, merged);
}

test("ObsidianHost > search paths put the vault assets subfolder ahead of plugin/bundled fallbacks, with no untyped assets-root entry", () => {
    const utils = buildUtils({ assetsDirectory: "assets" });
    const assetsDir = path.join(utils.vaultDirectory, "assets");
    const assetsCss = path.join(assetsDir, "css");
    const assetsJs = path.join(assetsDir, "js");

    expect(utils.folders.css[0]).toBe(assetsCss);
    expect(utils.folders.themes[0]).toBe(assetsCss);
    expect(utils.folders.highlight[0]).toBe(assetsCss);
    expect(utils.folders.scripts[0]).toBe(assetsJs);

    expect(utils.folders.css).not.toContain(assetsDir);
    expect(utils.folders.themes).not.toContain(assetsDir);
    expect(utils.folders.highlight).not.toContain(assetsDir);
    expect(utils.folders.scripts).not.toContain(assetsDir);
});

test("ObsidianHost > css and theme search paths share the same plugin-relative shape", () => {
    const utils = buildUtils({ assetsDirectory: "assets" });
    const pluginCss = path.join(utils.pluginDirectory, "css");

    expect(utils.folders.css).toContain(pluginCss);
    expect(utils.folders.themes).toContain(pluginCss);
});

test("ObsidianHost > without an assetsDirectory, fallback search paths are unchanged", () => {
    const utils = buildUtils({ assetsDirectory: "" });
    const pluginCss = path.join(utils.pluginDirectory, "css");
    const distTheme = path.join(utils.pluginDirectory, "dist", "theme");

    expect(utils.folders.css).toEqual([pluginCss]);
    expect(utils.folders.themes).toEqual([pluginCss, distTheme]);
});
