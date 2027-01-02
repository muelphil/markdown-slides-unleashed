import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { NodeHost } from "../src/cli/nodeHost";
import { DeckExporter } from "../src/presentation/export";
import { DEFAULT_SETTINGS } from "../src/settings";

let folder: string;
const write = (file: string, text: string) => {
    const target = path.join(folder, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
};
const read = (file: string) =>
    readFileSync(path.join(folder, "out", file), "utf-8");
const has = (file: string) => existsSync(path.join(folder, "out", file));
const messages = jest.fn();

class TestHost extends NodeHost {
    override notify(message: string): void {
        messages(message);
    }
    override openFolder(): void {}
}

const exporter = (shared = false) => {
    const host = new TestHost(
        { ...DEFAULT_SETTINGS, themesDirectory: "Themes" },
        path.join(folder, "vault"),
        path.join(folder, "plugin"),
        path.join(folder, "out"),
        shared,
    );
    return new DeckExporter(host);
};

beforeEach(() => {
    messages.mockClear();
    folder = mkdtempSync(path.join(tmpdir(), "slides-export-"));
    for (const name of ["components", "extensions", "builtin-themes"]) {
        mkdirSync(path.join(folder, "plugin", name), { recursive: true });
    }
    write("plugin/css/slides-unleashed.css", "css");
    write("plugin/dist/theme/black.css", "black");
    write("plugin/plugin/runtime.js", "runtime");
    write("vault/Talks/Talk.md", "# Talk\n\n![[map.png]]");
    write("vault/Pictures/map.png", "map");
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

test("an export has the page, its files and the libraries", async () => {
    await exporter().export("Talks/Talk.md");
    const page = read("Talk/index.html");
    expect(page).toContain("Talk</h1>");
    expect(page).toContain('src="Pictures/map.png"');
    expect(page).not.toContain("slides-unleashed/live");
    expect(read("Talk/Pictures/map.png")).toBe("map");
    expect(read("Talk/plugin/runtime.js")).toBe("runtime");
    expect(read("Talk/dist/theme/black.css")).toBe("black");
    expect(messages).not.toHaveBeenCalled();
});

test("a second export takes the place of the first", async () => {
    await exporter().export("Talks/Talk.md");
    write("vault/Talks/Talk.md", "# Again");
    await exporter().export("Talks/Talk.md");
    expect(read("Talk/index.html")).toContain("Again</h1>");
    expect(has("Talk/Pictures/map.png")).toBe(false);
});

test("an export that was interrupted can be repeated", async () => {
    rmSync(path.join(folder, "plugin/dist"), { recursive: true });
    await expect(exporter().export("Talks/Talk.md")).rejects.toThrow();
    write("plugin/dist/theme/black.css", "black");
    await exporter().export("Talks/Talk.md");
    expect(read("Talk/index.html")).toContain('src="Pictures/map.png"');
});

test("a folder with other files stays", async () => {
    write("out/Talk/index.html", "my website");
    write("out/Talk/thesis.docx", "work");
    await expect(exporter().export("Talks/Talk.md")).rejects.toThrow(
        "not an exported deck",
    );
    expect(read("Talk/thesis.docx")).toBe("work");
});

test("pages in folders of a website share the libraries", async () => {
    await exporter(true).export("Talks/Talk.md", "2026/talk/index.html");
    const page = read("2026/talk/index.html");
    expect(page).toContain('src="../../plugin/runtime.js"');
    expect(page).toContain('src="../../Pictures/map.png"');
    expect(read("Pictures/map.png")).toBe("map");
    expect(read("plugin/runtime.js")).toBe("runtime");
});

test("files next to the deck, and from outside the vault, come along", async () => {
    write("vault/Talks/film.mp4", "film");
    write("elsewhere.png", "elsewhere");
    const local = pathToFileURL(path.join(folder, "elsewhere.png"));
    write(
        "vault/Talks/Talk.md",
        `![](film.mp4)\n\n![](${local})\n\n![[gone.png]]`,
    );
    await exporter().export("Talks/Talk.md");
    expect(read("Talk/Talks/film.mp4")).toBe("film");
    const [address] = /files\/\w+\.png/.exec(read("Talk/index.html")) ?? [];
    expect(read(`Talk/${address}`)).toBe("elsewhere");
    expect(messages).toHaveBeenCalledWith("Not in the export: gone.png");
});

test("the style of a theme folder comes along", async () => {
    write("vault/Themes/mine/theme.yaml", "name: Mine\ncss: css/mine.css");
    write("vault/Themes/mine/css/mine.css", ".mine {}");
    write("vault/Talks/Talk.md", "---\ntheme: mine\n---\n# Talk");
    await exporter().export("Talks/Talk.md");
    expect(read("Talk/index.html")).toContain("Themes/mine/css/mine.css");
    expect(read("Talk/Themes/mine/css/mine.css")).toBe(".mine {}");
});
