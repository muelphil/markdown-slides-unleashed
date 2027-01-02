import type { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_FILES } from "../markdown/links";
import type { SlidesHost } from "../platform/host";
import { within } from "./answers";
import { SIGNATURE } from "./page";
import { DeckRenderer } from "./render";

/** Folders of the plugin that every page needs. */
const LIBRARIES = ["css", "dist", "plugin"];

/** Writes decks as folders that work without a server. */
export class DeckExporter {
    /** Shared folders that already have the libraries. */
    private readonly prepared = new Set<string>();

    constructor(private readonly host: SlidesHost) {}

    /**
     * @param deck Path in the vault.
     * @param page File in the export folder. By default the page has the name
     * of the deck in a shared folder, and is the start page of its own one.
     * @returns The folder.
     */
    async export(deck: string, page?: string): Promise<string> {
        const name = path.basename(deck, ".md");
        const isShared = this.host.sharedExport;
        const folder = isShared
            ? this.host.exportDirectory
            : path.join(this.host.exportDirectory, name);
        const file = page ?? (isShared ? `${name}.html` : "index.html");

        // Links start at the page, which can be in a folder.
        const base = "../".repeat(file.split("/").length - 1);
        const { html, media, files } = new DeckRenderer(
            this.host,
            base,
            true,
        ).render(deck);

        if (!isShared) await clear(folder);
        // First, so that a folder that is not finished is known as an export.
        await write(path.join(folder, file), html);
        await this.addLibraries(folder, isShared);
        for (const [address, source] of files) {
            if (existsSync(source)) {
                await copy(source, path.join(folder, address));
            }
        }
        let content = html;
        const missing: string[] = [];
        for (const address of media) {
            if (/^(?:[a-z][\w+.-]+:|\/\/)/i.test(address)) continue;
            if (address.startsWith(LOCAL_FILES)) {
                const local = await this.addLocalFile(address, folder);
                if (local) content = content.replaceAll(address, base + local);
                else missing.push(address);
            } else if (
                !(await this.addMedia(address, { deck, file, folder, base }))
            ) {
                missing.push(address);
            }
        }
        await write(path.join(folder, file), content);
        if (missing.length > 0) {
            this.host.notify(`Not in the export: ${missing.join(", ")}`);
        }
        this.host.openFolder(folder);
        return folder;
    }

    private async addLibraries(
        folder: string,
        isShared: boolean,
    ): Promise<void> {
        if (isShared && this.prepared.has(folder)) return;
        const copies = await Promise.allSettled(
            LIBRARIES.map((name) =>
                copy(
                    path.join(this.host.pluginDirectory, name),
                    path.join(folder, name),
                ),
            ),
        );
        // Only when all have ended, so that none is in the way of a new try.
        for (const copied of copies) {
            if (copied.status === "rejected") throw copied.reason;
        }
        this.prepared.add(folder);
    }

    /** A file of the vault, or one that only a link next to the deck finds. */
    private async addMedia(
        address: string,
        {
            deck,
            file,
            folder,
            base,
        }: { deck: string; file: string; folder: string; base: string },
    ): Promise<boolean> {
        const inExport = path.join(path.dirname(file), address);
        const target = within(folder, inExport);
        if (!target) return false;
        const link = address.slice(address.startsWith(base) ? base.length : 0);
        const source = [link, path.join(path.dirname(deck), address)]
            .map((name) => this.host.locate(name))
            .find((name) => existsSync(name));
        if (source) await copy(source, target);
        return source !== undefined;
    }

    /**
     * A file from somewhere else on this computer. Its name gets a part of a
     * hash, because there can be others with the same name.
     *
     * @returns Where it is in the export.
     */
    private async addLocalFile(
        address: string,
        folder: string,
    ): Promise<string | null> {
        const url = address.replace(LOCAL_FILES, "file://");
        const content = await this.host.fetchLocalFile(url);
        if (!content) return null;
        const hash = createHash("sha256").update(url).digest("hex");
        const type = path.extname(new URL(url).pathname);
        const name = `files/${hash.slice(0, 12)}${type}`;
        await write(path.join(folder, name), content);
        return name;
    }
}

async function write(file: string, content: string | Buffer): Promise<void> {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
}

async function copy(from: string, to: string): Promise<void> {
    await mkdir(path.dirname(to), { recursive: true });
    await cp(from, to, { recursive: true });
}

/** An export replaces its folder. Never delete one that holds other files. */
async function clear(folder: string): Promise<void> {
    if (!existsSync(folder) || (await readdir(folder)).length === 0) return;
    const page = path.join(folder, "index.html");
    const text = existsSync(page) ? await readFile(page, "utf-8") : "";
    if (!text.includes(SIGNATURE)) {
        throw new Error(`${folder} exists and is not an exported deck`);
    }
    await rm(folder, { recursive: true, force: true });
}
