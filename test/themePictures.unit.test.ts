import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NodeHost } from "../src/cli/nodeHost";
import { ThemePictures } from "../src/editor/themePictures";
import { DEFAULT_SETTINGS } from "../src/settings";

let root: string;
let asked: string[];
let pictures: ThemePictures;

const write = (file: string, text = "") => {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
};

beforeEach(() => {
    Object.assign(globalThis, { window: globalThis });
    jest.spyOn(console, "warn").mockImplementation(() => {});
    root = mkdtempSync(path.join(tmpdir(), "slides-pictures-"));
    write("skills/create-theme/test-deck.md", "---\ntheme: any\n---\n# A");
    for (const folder of ["builtin-themes", "components"]) {
        mkdirSync(path.join(root, folder));
    }
    write("Themes/bare/theme.yaml", "description: No picture\n");
    write("Themes/own/theme.yaml", "description: Brings its picture\n");
    write("Themes/own/preview.png", "picture");
    asked = [];
    const settings = { ...DEFAULT_SETTINGS, themesDirectory: "Themes" };
    const host = new NodeHost(settings, root, root, "");
    pictures = new ThemePictures(
        () => host,
        (markdown) => {
            asked.push(/theme: "?([\w-]+)/.exec(markdown)?.[1] ?? "");
            return Promise.reject(new Error("No windows here"));
        },
    );
});
afterEach(() => {
    pictures.close();
    jest.restoreAllMocks();
    rmSync(root, { recursive: true, force: true });
});

const settled = () => new Promise((resolve) => setTimeout(resolve, 150));

test("themes without a picture get one, and only once", async () => {
    pictures.prepareThemes(20);
    pictures.prepareThemes(20);
    await settled();
    expect(asked).toEqual(["bare"]);
    pictures.prepareThemes(0);
    await settled();
    expect(asked).toEqual(["bare"]);
});

test("nothing starts after the plugin was turned off", async () => {
    pictures.prepareThemes(20);
    pictures.close();
    await settled();
    expect(asked).toEqual([]);
});
