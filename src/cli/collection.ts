import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { UsageError } from "./usage";

/** One deck of a folder with many. */
export interface Presentation {
    /** Path of the note, relative to the folder. */
    deck: string;
    /** Folder on the website, or empty for the start page. */
    address: string;
    /** For the start page. The default is the title of the deck. */
    title?: string;
    /** For the order there, such as `2026-03-01`. */
    date?: string;
    /** `false`: published, but not on the start page. */
    listed: boolean;
}

export interface Collection {
    title: string;
    presentations: Presentation[];
}

interface Entry {
    deck?: string;
    title?: string;
    date?: string;
    listed?: boolean;
}

const CONFIG = ["presentations.yml", "presentations.yaml"];
const START = "index";
/** Notes about a repository, in any folder. */
const ABOUT =
    /^(readme|license|changelog|contributing|agents|claude|code_of_conduct|security)\.md$/i;
/** Folders with the libraries, next to those of the presentations. */
const RESERVED = ["css", "dist", "plugin"];

/**
 * Presentations in a folder. Each folder in it with notes is one, and so is
 * each note next to them. `presentations.yml` changes that.
 */
export function readCollection(folder: string, ignored: string[]): Collection {
    const skip = new Set(ignored.map((name) => path.resolve(folder, name)));
    const { title, auto, entries } = readConfig(folder);
    const found = auto ? discover(folder, skip) : new Map<string, string>();
    const chosen = new Map<string, Presentation>();
    for (const [address, entry] of entries) {
        if (entry === null) continue;
        const deck = entry.deck
            ? findDeck(folder, entry.deck)
            : (found.get(address) ?? findDeck(folder, address));
        if (!deck) {
            throw new UsageError(
                entry.deck
                    ? `presentations.yml: cannot find ${entry.deck}`
                    : `presentations.yml: "${address}" needs a deck`,
            );
        }
        const { title, date, listed = true } = entry;
        chosen.set(address, { deck, address, title, date, listed });
    }
    // An address in the file can take the place of the one from the folder.
    const named = new Set([...chosen.values()].map(({ deck }) => deck));
    for (const [address, deck] of found) {
        if (entries.has(address) || named.has(deck)) continue;
        chosen.set(address, { deck, address, listed: true });
    }
    const presentations = [...chosen.values()];
    if (presentations.length === 0) {
        throw new UsageError(`There are no presentations in ${folder}`);
    }
    checkAddresses(presentations);
    return { title, presentations };
}

/** Decks by their address. */
function discover(root: string, skip: Set<string>): Map<string, string> {
    const found = new Map<string, string>();
    const add = (name: string, deck: string) => {
        const address = name === START ? "" : name.replace(/\s+/g, "-");
        const other = found.get(address);
        if (other !== undefined) {
            throw new UsageError(
                `${other} and ${deck} would have the same address. Choose one in presentations.yml`,
            );
        }
        found.set(address, deck);
    };
    for (const name of notesIn(root)) add(withoutExtension(name), name);
    const visit = (folder: string) => {
        for (const name of foldersIn(path.join(root, folder))) {
            const inner = folder ? `${folder}/${name}` : name;
            if (skip.has(path.resolve(root, inner))) continue;
            const deck = mainNote(path.join(root, inner));
            // Folders without a note can hold others, such as one for a year.
            if (deck) add(inner, `${inner}/${deck}`);
            else visit(inner);
        }
    };
    visit("");
    return found;
}

/** `Slides.md`, `index.md`, the note called like its folder, or the first. */
function mainNote(folder: string): string | undefined {
    const notes = notesIn(folder);
    return (
        ["slides", START, path.basename(folder).toLowerCase()]
            .map((name) =>
                notes.find(
                    (note) => withoutExtension(note).toLowerCase() === name,
                ),
            )
            .find(Boolean) ?? notes[0]
    );
}

/** Names with `_` or `.` in front are for drafts and settings. */
const isVisible = (name: string) =>
    !/^[._]/.test(name) && name !== "node_modules";

const collator = new Intl.Collator("en", { numeric: true });

const byName = (a: string, b: string) => collator.compare(a, b);

const withoutExtension = (name: string) => name.replace(/\.md$/i, "");

function notesIn(folder: string): string[] {
    return readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map(({ name }) => name)
        .filter((name) => /\.md$/i.test(name) && isVisible(name))
        .filter((name) => !ABOUT.test(name))
        .sort(byName);
}

function foldersIn(folder: string): string[] {
    return readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && isVisible(entry.name))
        .map(({ name }) => name)
        .sort(byName);
}

/** A note, or the main note of a folder. */
function findDeck(root: string, name: string): string | undefined {
    const file = path.join(root, name);
    const inside = path.relative(root, file);
    if (inside.startsWith("..") || !existsSync(file)) return undefined;
    const slashed = inside.split(path.sep).join("/");
    if (statSync(file).isFile()) return slashed;
    const note = mainNote(file);
    return note && `${slashed}/${note}`;
}

function readConfig(folder: string) {
    const file = CONFIG.map((name) => path.join(folder, name)).find((name) =>
        existsSync(name),
    );
    const data = file ? readYaml(file) : {};
    const { title, auto, presentations, ...rest } = asDict(data, "the file");
    refuseOthers(rest, "title, auto or presentations");
    if (auto !== undefined && typeof auto !== "boolean") {
        throw new UsageError("presentations.yml: auto is true or false");
    }
    const entries = Object.entries(asDict(presentations, "presentations")).map(
        ([address, value]): [string, Entry | null] => [
            address.replace(/^\/|\/$/g, ""),
            readEntry(address, value),
        ],
    );
    return {
        title: textOf(title) ?? "Presentations",
        auto: auto !== false,
        entries: new Map(entries),
    };
}

/** `false` leaves a presentation out. */
function readEntry(address: string, value: unknown): Entry | null {
    if (value === false) return null;
    if (value === true || value === null) return {};
    if (typeof value === "string") return { deck: value };
    const { deck, title, date, listed, ...rest } = asDict(value, address);
    refuseOthers(rest, "deck, title, date or listed");
    if (date !== undefined && !/^\d{4}-\d\d-\d\d$/.test(textOf(date) ?? "")) {
        throw new UsageError(
            `presentations.yml: the date of ${address} has to look like 2026-03-01`,
        );
    }
    return {
        deck: typeof deck === "string" ? deck : undefined,
        title: textOf(title),
        date: textOf(date),
        listed: listed !== false,
    };
}

/** Names such as 2025 are numbers in YAML. */
const textOf = (value: unknown): string | undefined =>
    typeof value === "string" || typeof value === "number"
        ? String(value)
        : undefined;

function readYaml(file: string): unknown {
    try {
        return parse(readFileSync(file, "utf-8"));
    } catch (error) {
        throw new UsageError(`presentations.yml: ${(error as Error).message}`);
    }
}

function asDict(value: unknown, place: string): Record<string, unknown> {
    if (value === undefined || value === null) return {};
    if (typeof value === "object" && !Array.isArray(value)) {
        return value as Record<string, unknown>;
    }
    throw new UsageError(
        `presentations.yml: ${place} needs lines like "name: value"`,
    );
}

/** A typo would otherwise publish what should stay private. */
function refuseOthers(rest: Record<string, unknown>, known: string): void {
    const [name] = Object.keys(rest);
    if (name !== undefined) {
        throw new UsageError(
            `presentations.yml: unknown word "${name}". Use ${known}`,
        );
    }
}

function checkAddresses(presentations: Presentation[]): void {
    const seen = new Set<string>();
    for (const { address } of presentations) {
        const parts = address.split("/");
        const isOdd =
            /[\\?#%:*"<>|]/.test(address) ||
            (address !== "" && parts.some((part) => /^\.*$/.test(part.trim())));
        if (isOdd || RESERVED.includes(parts[0].toLowerCase())) {
            throw new UsageError(
                `"${address}" cannot be an address. Choose another one in presentations.yml`,
            );
        }
        // Windows and macOS do not tell the two apart.
        const key = address.toLowerCase();
        if (seen.has(key)) {
            throw new UsageError(`Two presentations have the address ${key}`);
        }
        seen.add(key);
    }
}
