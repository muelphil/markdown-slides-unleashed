import { gzipSync } from "node:zlib";
import { parse } from "yaml";
import { readThemeSource } from "../src/core/resources/themeSource";
import {
    archiveOf,
    findThemes,
    readArchive,
} from "../src/platform/themeArchive";

const LONG = `ink/templates/${"long-".repeat(25)}name.md`;
const FILES = {
    "README.md": "Themes",
    "ink/theme.yaml": "extends: Base\ncss: css/ink.css",
    "ink/css/ink.css": "x".repeat(700),
    "ink/.DS_Store": "",
    [LONG]: "long",
    ".demo/hidden/theme.yaml": "name: Hidden",
    "shared/base/theme.yaml": "name: Base\nextends: meridian",
    "other/theme.md": "---\nname: Other\n---\n",
};

/** As `git archive` writes it. */
function pack(files: Record<string, string>): ArrayBuffer {
    const entry = (path: string, type: string, text: string): Buffer => {
        const content = Buffer.from(text);
        const block = Buffer.alloc(512 * (1 + Math.ceil(content.length / 512)));
        block.write(path, 0, 100);
        block.write(content.length.toString(8).padStart(11, "0"), 124);
        block.write(type, 156);
        content.copy(block, 512);
        return block;
    };
    const parts = Object.entries(files).flatMap(([name, text]) => {
        const path = `themes-1a2b/${name}`;
        if (path.length < 100) return [entry(path, "0", text)];
        const line = ` path=${path}\n`;
        const size = String(line.length + 3);
        return [
            entry("pax", "x", size + line),
            entry(path.slice(0, 100), "0", text),
        ];
    });
    const data = gzipSync(
        Buffer.concat([
            entry("pax_global_header", "g", "52 comment=1a2b\n"),
            entry("themes-1a2b/", "5", ""),
            ...parts,
            Buffer.alloc(1024),
        ]),
    );
    return new Uint8Array(data).buffer;
}

function install(address: string, files: Record<string, string> = FILES) {
    const source = readThemeSource(`https://github.com/a/${address}`);
    if (!source) throw new Error("Not an address");
    return findThemes(readArchive(pack(files)), source, parse).map(
        ({ id, files }) => ({
            id,
            files: Object.fromEntries(
                [...files].map(([name, content]) => [
                    name,
                    Buffer.from(content).toString(),
                ]),
            ),
        }),
    );
}

describe("themes from GitHub", () => {
    it("takes the folder, and the themes that it extends", () => {
        const [ink, base, ...others] = install("themes/tree/main/ink");
        expect(others).toEqual([]);
        expect(base.id).toBe("base");
        expect(ink).toEqual({
            id: "ink",
            files: {
                "theme.yaml": FILES["ink/theme.yaml"],
                "css/ink.css": FILES["ink/css/ink.css"],
                [LONG.slice("ink/".length)]: "long",
            },
        });
    });

    it("takes all themes of a repository, or of a folder", () => {
        const ids = (address: string) => install(address).map(({ id }) => id);
        expect(ids("themes")).toEqual(["ink", "base", "other"]);
        expect(ids("themes/tree/main/shared")).toEqual(["base"]);
        expect(ids("themes/tree/main/nothing")).toEqual([]);
    });

    it("keeps nothing of the archive but the file", () => {
        const source = readThemeSource("https://github.com/a/themes");
        if (!source) throw new Error("Not an address");
        const [ink] = findThemes(readArchive(pack(FILES)), source, parse);
        // Obsidian writes the whole buffer.
        expect(ink.files.get("css/ink.css")?.buffer.byteLength).toBe(700);
    });

    it("names a theme at the top after its repository", () => {
        const files = { "theme.yaml": "name: A", "templates/a.md": "a" };
        expect(install("my-theme", files)).toEqual([{ id: "my-theme", files }]);
    });

    it("writes nothing outside of the folder", () => {
        for (const name of ["ink/../../a.js", "ink/..\\a.js", "ink/a:b"]) {
            expect(() =>
                install("themes/tree/main/ink", { ...FILES, [name]: "" }),
            ).toThrow("does not work here");
        }
    });

    it("asks for a branch, or the default one", () => {
        const address = (name: string) => {
            const source = readThemeSource(`https://github.com/a/${name}`);
            return source && archiveOf(source);
        };
        expect(address("b")).toBe("https://github.com/a/b/archive/HEAD.tar.gz");
        expect(address("b/tree/v1/c")).toBe(
            "https://github.com/a/b/archive/v1.tar.gz",
        );
    });
});
