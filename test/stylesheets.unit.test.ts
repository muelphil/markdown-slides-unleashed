import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
    findAsset,
    findStylesheet,
    isUrl,
    withCssExtension,
} from "../src/platform/assets";

const FILES = [
    "/vault/assets/css/own.css",
    "/plugin/css/own.css",
    "/plugin/css/layout.css",
    "/plugin/css/dark/night.css",
    "/vault/Talks/beside.css",
    "/vault/secret.css",
];
const FOLDERS = ["/vault/assets/css", "/plugin/css"];
/** Without the letter of the drive that Windows may add. */
const exists = (file: string) => FILES.includes(file.replace(/^[A-Z]:/i, ""));
const find = (name: string) => findAsset(name, FOLDERS, "/vault/Talks", exists);

describe("a stylesheet of a deck", () => {
    it.each([
        ["the first folder wins", "own.css", "/vault/assets/css/own.css"],
        ["another folder", "layout.css", "/plugin/css/layout.css"],
        ["a folder in it", "dark/night.css", "/plugin/css/dark/night.css"],
        ["the name of the folder", "css/layout.css", "/plugin/css/layout.css"],
        ["Windows", "dark\\night.css", "/plugin/css/dark/night.css"],
        ["next to the deck", "beside.css", "/vault/Talks/beside.css"],
        ["only next to it", "./beside.css", "/vault/Talks/beside.css"],
    ])("is found: %s", (_, name, file) => {
        expect(find(name)).toBe(file);
    });

    it.each([
        ["no name", " "],
        ["no file", "other.css"],
        ["not next to the deck", "./layout.css"],
        ["another folder", "scss/layout.css"],
        ["only the folder", "css"],
        ["outside of the folder of the deck", "./../secret.css"],
    ])("is not found: %s", (_, name) => {
        expect(find(name)).toBeNull();
    });

    it("needs no ending, and is looked up on the disk", () => {
        const folder = mkdtempSync(path.join(tmpdir(), "slides-css-"));
        mkdirSync(path.join(folder, "css"));
        writeFileSync(path.join(folder, "css/black.css"), "");
        const found = findStylesheet(
            "black",
            [path.join(folder, "css")],
            folder,
        );
        expect(found).toMatch(/\/css\/black\.css$/);
        rmSync(folder, { recursive: true });
    });
});

test.each([
    ["black", "black.css"],
    ["black.css", "black.css"],
    ["https://a.b/c", "https://a.b/c"],
    ["//a.b/c", "//a.b/c"],
])("%s is the file %s", (name, file) => {
    expect(withCssExtension(name)).toBe(file);
});

test("a drive is no address on the web", () => {
    expect(isUrl("C:/a.css")).toBe(false);
    expect(isUrl("HTTPS://a.b")).toBe(true);
});
