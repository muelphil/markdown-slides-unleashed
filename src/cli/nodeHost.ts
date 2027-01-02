import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
// By its file, as "moment" stands for the copy inside Obsidian.
import moment from "moment/moment";
import { parse } from "yaml";
import { formatWithMoment } from "../platform/dates";
import { SlidesHost } from "../platform/host";
import type { Settings } from "../settings";
import { print } from "./print";

const IGNORED = new Set(["node_modules"]);

/** Reads a folder of notes without Obsidian. */
export class NodeHost extends SlidesHost {
    constructor(
        settings: Settings,
        private readonly root: string,
        plugin: string,
        private readonly out: string,
        private readonly shared = false,
    ) {
        super(settings, { vault: `${root}/`, plugin: `${plugin}/` });
    }

    override get sharedExport(): boolean {
        return this.shared;
    }

    override get exportDirectory(): string {
        return this.out;
    }

    get vaultName(): string {
        return path.basename(this.root);
    }

    protected listFiles(): string[] {
        return this.scan("");
    }

    openDeck(deck: string): void {
        this.preferFolder(path.posix.dirname(deck));
    }

    compile(deck: string) {
        this.openDeck(deck);
        return this.decks.compile(deck, this.readFile(deck) ?? "");
    }

    parseYaml(text: string): unknown {
        return parse(text);
    }

    formatDate(value: unknown, format: string): string | null {
        return formatWithMoment(moment, value, format);
    }

    async fetchLocalFile(url: string): Promise<Buffer | null> {
        try {
            return await readFile(fileURLToPath(url));
        } catch {
            return null;
        }
    }

    notify(message: string): void {
        console.error(message);
    }

    openFolder(folder: string): void {
        // One folder for all decks is no news after each of them.
        if (!this.shared) print(folder);
    }

    /** Hidden folders hold settings and caches, not notes. */
    private scan(folder: string): string[] {
        return readdirSync(path.join(this.root, folder), {
            withFileTypes: true,
        }).flatMap((entry) => {
            if (entry.name.startsWith(".") || IGNORED.has(entry.name)) {
                return [];
            }
            const file = folder ? `${folder}/${entry.name}` : entry.name;
            return entry.isDirectory() ? this.scan(file) : [file];
        });
    }
}
