import { spawn } from "node:child_process";
import { once } from "node:events";
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    statSync,
    utimesSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { type PackedFiles, unpackFiles } from "../src/platform/packedFiles";

/** The same format as in packFiles.mjs. */
function pack(version: string, files: Record<string, string>): PackedFiles {
    const index = Object.entries(files).map(([name, text]) => [
        name,
        Buffer.byteLength(text),
    ]);
    const archive = `${JSON.stringify(index)}\n${Object.values(files).join("")}`;
    return { version, data: brotliCompressSync(archive).toString("base64") };
}

describe("files that main.js carries", () => {
    let folder: string;
    const read = (name: string) =>
        readFileSync(path.join(folder, name), "utf-8");

    beforeEach(() => {
        folder = mkdtempSync(path.join(tmpdir(), "slides-unleashed-"));
        writeFileSync(path.join(folder, "data.json"), "{}");
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    test("are written once per version", () => {
        const first = pack("1", { "dist/reveal.js": "öne", "cli.js": "cli" });
        expect(unpackFiles(folder, first)).toBe(true);
        expect(read("dist/reveal.js")).toBe("öne");
        expect(read("cli.js")).toBe("cli");
        expect(unpackFiles(folder, first)).toBe(false);
        expect(
            unpackFiles(folder, pack("2", { "dist/reveal.js": "two" })),
        ).toBe(true);
        expect(read("dist/reveal.js")).toBe("two");
    });

    test("replace the folders they are in and leave settings alone", () => {
        mkdirSync(path.join(folder, "components"));
        writeFileSync(path.join(folder, "components/old.md"), "");
        unpackFiles(folder, pack("1", { "components/new.md": "x" }));
        expect(existsSync(path.join(folder, "components/old.md"))).toBe(false);
        expect(read("components/new.md")).toBe("x");
        expect(read("data.json")).toBe("{}");
    });

    test("arrive also while another program uses an old folder", async () => {
        unpackFiles(
            folder,
            pack("1", { "themes/a/a.md": "1", "themes/old/b.md": "1" }),
        );
        const script = "console.log(1); setTimeout(() => {}, 20000)";
        const program = spawn(process.execPath, ["-e", script], {
            cwd: path.join(folder, "themes/old"),
        });
        await once(program.stdout, "data");
        const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
        try {
            const next = pack("2", {
                "themes/a/a.md": "2",
                "themes/new/c.md": "2",
            });
            expect(unpackFiles(folder, next)).toBe(true);
            expect(read("themes/a/a.md")).toBe("2");
            expect(read("themes/new/c.md")).toBe("2");
            expect(existsSync(path.join(folder, "themes/old/b.md"))).toBe(
                false,
            );
            expect(unpackFiles(folder, next)).toBe(false);
        } finally {
            warn.mockRestore();
            program.kill();
            await once(program, "exit");
        }
    });

    test("complete a folder that an update has left half empty", () => {
        const files = { "themes/a/a.md": "1", "themes/b/b.md": "1" };
        unpackFiles(folder, pack("1", files));
        rmSync(path.join(folder, "themes/a"), { recursive: true });
        unpackFiles(folder, pack("2", files));
        expect(read("themes/a/a.md")).toBe("1");
    });

    test("stay untouched when they are the same", () => {
        unpackFiles(folder, pack("1", { "dist/a.js": "a" }));
        const file = path.join(folder, "dist/a.js");
        utimesSync(file, 1000, 1000);
        unpackFiles(folder, pack("2", { "dist/a.js": "a", "dist/b.js": "b" }));
        expect(statSync(file).mtimeMs).toBe(1_000_000);
    });

    test("are written again when the version file is broken", () => {
        writeFileSync(path.join(folder, "distVersion.json"), "{");
        expect(unpackFiles(folder, pack("1", { "a/b.js": "x" }))).toBe(true);
    });
});
