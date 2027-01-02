import { gunzipSync } from "node:zlib";
import { splitFrontmatter } from "../core/resources/frontmatter";
import {
    readThemeSource,
    type ThemeSource,
} from "../core/resources/themeSource";
import { type Dict, isDict, toText } from "../core/types";

/** Files by their path. */
type Files = Map<string, Uint8Array>;

/** A theme to install: the name of its folder, and what goes into it. */
export interface PackedTheme {
    id: string;
    files: Map<string, Uint8Array<ArrayBuffer>>;
}

const BLOCK = 512;
const MANIFEST = /^(?:(.*)\/)?theme\.(?:ya?ml|md)$/;
/** Windows does not allow these in names, and "..\" would leave the folder. */
const UNSAFE = /[\\:*?"<>|]/;

/** Where GitHub offers the files of a repository. */
export function archiveOf({ repository, ref = "HEAD" }: ThemeSource): string {
    return `${repository.replace(/\.git$/, "")}/archive/${ref}.tar.gz`;
}

/** Files of a `.tar.gz` from GitHub, without the folder around all of them. */
export function readArchive(archive: ArrayBuffer): Files {
    const data = gunzipSync(new Uint8Array(archive));
    const files: Files = new Map();
    /** Paths that are too long for the header come before it. */
    let longPath: string | undefined;
    let next = 0;
    while (next + BLOCK <= data.length && data[next] !== 0) {
        const at = next;
        const field = (start: number, length: number) =>
            data
                .toString("utf8", at + start, at + start + length)
                .replace(/\0.*$/s, "");
        const size = Number.parseInt(field(124, 12), 8) || 0;
        const type = field(156, 1);
        const start = at + BLOCK;
        const content = data.subarray(start, start + size);
        next = start + Math.ceil(size / BLOCK) * BLOCK;
        if (type === "x") {
            longPath = /^\d+ path=(.*)$/m.exec(content.toString("utf8"))?.[1];
            continue;
        }
        const prefix = field(345, 155);
        const path = longPath ?? (prefix ? `${prefix}/` : "") + field(0, 100);
        longPath = undefined;
        // Links and folders have other types.
        if (type !== "" && type !== "0") continue;
        files.set(path.slice(path.indexOf("/") + 1), content);
    }
    return files;
}

/**
 * The theme that an address names, or all themes below it, and those of the
 * same repository that they extend.
 */
export function findThemes(
    files: Files,
    source: ThemeSource,
    parseYaml: (text: string) => unknown,
): PackedTheme[] {
    const themes = [...files].flatMap(([path, content]) => {
        const match = MANIFEST.exec(path);
        if (!match) return [];
        const folder = match[1] ?? "";
        if (isHidden(folder)) return [];
        const text = Buffer.from(content).toString("utf8");
        const manifest = path.endsWith(".md")
            ? splitFrontmatter(text, parseYaml).properties
            : parse(text, parseYaml);
        const id = folder.split("/").at(-1) || source.folder;
        return [{ id, folder, manifest }];
    });
    const exact = themes.filter(({ folder }) => folder === source.path);
    const chosen = new Set(
        exact.length > 0
            ? exact
            : themes.filter(({ folder }) => isIn(folder, source.path)),
    );
    // A set also visits what is added on the way.
    for (const { manifest } of chosen) {
        const name = toText(manifest.extends);
        const key = (readThemeSource(name)?.id ?? name).toLowerCase();
        const parent =
            themes.find(({ id }) => id.toLowerCase() === key) ??
            themes.find(
                ({ manifest }) => toText(manifest.name).toLowerCase() === key,
            );
        if (key && parent) chosen.add(parent);
    }
    return [...chosen].map(({ id, folder }) => ({
        id,
        files: filesIn(files, folder),
    }));
}

function parse(text: string, parseYaml: (text: string) => unknown): Dict {
    try {
        const value = parseYaml(text);
        return isDict(value) ? value : {};
    } catch {
        // The deck reports it, with the line.
        return {};
    }
}

/** Hidden files are for Git and editors. */
const isHidden = (path: string): boolean => /(?:^|\/)\.[^./]/.test(path);

const isIn = (path: string, folder: string): boolean =>
    folder === "" || path.startsWith(`${folder}/`);

function filesIn(files: Files, folder: string): PackedTheme["files"] {
    const found: PackedTheme["files"] = new Map();
    for (const [path, content] of files) {
        if (!isIn(path, folder)) continue;
        const name = folder ? path.slice(folder.length + 1) : path;
        if (!name || isHidden(name)) continue;
        const parts = name.split("/");
        if (parts.some((part) => !part || part === ".." || UNSAFE.test(part))) {
            throw new Error(`The file name “${name}” does not work here`);
        }
        // A copy, because `content` is a view of the whole archive.
        found.set(name, new Uint8Array(content));
    }
    return found;
}
