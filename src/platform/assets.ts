import { existsSync } from "node:fs";
import path from "node:path";

/** For tests, which have no files. */
type Exists = (file: string) => boolean;

/** Whether something is an address on the web, and not a file. */
export function isUrl(name: string): boolean {
    return /^(?:[a-z][\w+.-]+:)?\/\//i.test(name);
}

/** `theme: black` means `black.css`. */
export function withCssExtension(name: string): string {
    return isUrl(name) || path.extname(name) ? name : `${name}.css`;
}

/** A stylesheet by its name, with or without `.css`. */
export function findStylesheet(
    name: string,
    folders: string[],
    deckFolder: string,
): string | null {
    return findAsset(withCssExtension(name), folders, deckFolder);
}

/** A file in one of the folders or next to the deck. `./` is only the latter. */
export function findAsset(
    name: string,
    folders: string[],
    deckFolder: string,
    exists: Exists = existsSync,
): string | null {
    if (name.startsWith("./")) return findBeside(name, deckFolder, exists);
    return (
        findInFolders(name, folders, exists) ??
        findBeside(`./${name}`, deckFolder, exists)
    );
}

/**
 * A file in one of the folders. `css/a.css` also finds `a.css` in a folder
 * `css`, because people write the folder when they see it in their vault.
 */
export function findInFolders(
    name: string,
    folders: string[],
    exists: Exists = existsSync,
): string | null {
    const file = name.trim().replaceAll("\\", "/");
    if (!file) return null;
    const find = (link: string) =>
        folders.map((folder) => join(folder, link)).find(exists) ?? null;

    const [first, ...rest] = file.split("/");
    const isKnown = folders.some((folder) => path.basename(folder) === first);
    return (
        find(file) ?? (isKnown && rest.length > 0 ? find(rest.join("/")) : null)
    );
}

/** Only files below the folder of the deck. */
export function findBeside(
    name: string,
    deckFolder: string,
    exists: Exists = existsSync,
): string | null {
    const parts = name.replaceAll("\\", "/").split("/");
    if (parts[0] !== "." || parts.includes("..")) return null;
    const file = join(deckFolder, parts.slice(1).join("/"));
    return exists(file) ? file : null;
}

/** With forward slashes everywhere, as addresses have them. */
function join(...parts: string[]): string {
    return path.normalize(path.join(...parts)).replaceAll("\\", "/");
}
