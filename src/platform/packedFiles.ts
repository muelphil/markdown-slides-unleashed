import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";

const VERSION_FILE = "distVersion.json";
const ATTEMPTS = 5;

/** Files that main.js carries, because Obsidian installs nothing else. */
export interface PackedFiles {
    /** Changes with the content. */
    version: string;
    /** What `packFiles.mjs` wrote: Brotli, as base64. */
    data: string;
}

/**
 * Write the libraries, components and themes next to main.js, once per
 * version. The browser and the command line read them from there.
 *
 * Nothing is deleted before the new files are there. On Windows, a folder that
 * another program looks into cannot be removed, and would stop the update with
 * the themes gone.
 */
export function unpackFiles(
    folder: string,
    { version, data }: PackedFiles,
): boolean {
    if (installedVersion(folder) === version) return false;
    const files = readArchive(data);
    for (const { name, content } of files) {
        write(path.join(folder, name), content);
    }
    const keep = new Set(files.map(({ name }) => path.join(folder, name)));
    const folders = files.flatMap(({ name }) =>
        name.includes("/") ? [name.slice(0, name.indexOf("/"))] : [],
    );
    for (const name of new Set(folders)) {
        removeOthers(path.join(folder, name), keep);
    }
    // Last, so that an interrupted start tries again.
    write(
        path.join(folder, VERSION_FILE),
        Buffer.from(`${JSON.stringify({ version })}\n`),
    );
    return true;
}

function write(target: string, content: Buffer): void {
    if (isSame(target, content)) return;
    mkdirSync(path.dirname(target), { recursive: true });
    for (let attempt = 1; ; attempt++) {
        try {
            writeFileSync(target, content);
            return;
        } catch (error) {
            // A virus scanner or a sync program lets go after a moment.
            if (attempt === ATTEMPTS) throw error;
            pause(attempt * 20);
        }
    }
}

function isSame(file: string, content: Buffer): boolean {
    try {
        return (
            statSync(file).size === content.length &&
            readFileSync(file).equals(content)
        );
    } catch {
        return false;
    }
}

/** What an older version has left. If it stays, it does no harm. */
function removeOthers(folder: string, keep: ReadonlySet<string>): void {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const target = path.join(folder, entry.name);
        try {
            if (entry.isDirectory()) {
                removeOthers(target, keep);
                if (readdirSync(target).length === 0) rmdirSync(target);
            } else if (!keep.has(target)) {
                rmSync(target, { force: true });
            }
        } catch (error) {
            console.warn("Slides Unleashed: could not remove", target, error);
        }
    }
}

/** The start waits for these files, so this waits, too. */
function pause(milliseconds: number): void {
    const end = Date.now() + milliseconds;
    while (Date.now() < end);
}

/** A line of JSON with names and sizes, then the contents. */
function readArchive(data: string): { name: string; content: Buffer }[] {
    const archive = brotliDecompressSync(Buffer.from(data, "base64"));
    let start = archive.indexOf("\n") + 1;
    const index = JSON.parse(archive.toString("utf-8", 0, start)) as [
        string,
        number,
    ][];
    return index.map(([name, size]) => {
        const content = archive.subarray(start, start + size);
        start += size;
        return { name, content };
    });
}

function installedVersion(folder: string): string | null {
    const file = path.join(folder, VERSION_FILE);
    if (!existsSync(file)) return null;
    try {
        return (JSON.parse(readFileSync(file, "utf-8")) as PackedFiles).version;
    } catch {
        return null;
    }
}
