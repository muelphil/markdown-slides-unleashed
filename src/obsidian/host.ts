import { Buffer } from "node:buffer";
import path from "node:path";
import {
    type App,
    FileSystemAdapter,
    moment,
    Notice,
    Platform,
    parseYaml,
    requestUrl,
} from "obsidian";
import type { DeckExtension } from "../core/extensions";
import { formatWithMoment } from "../platform/dates";
import { SlidesHost } from "../platform/host";
import type { Settings } from "../settings";

/** The vault, as Obsidian knows it. */
export class ObsidianHost extends SlidesHost {
    constructor(
        private readonly app: App,
        settings: Settings,
        registered: DeckExtension[] = [],
    ) {
        const { adapter, configDir } = app.vault;
        if (!(adapter instanceof FileSystemAdapter)) {
            throw new Error("Slides Unleashed needs Obsidian on a computer");
        }
        const vault = `${adapter.getBasePath()}/`;
        const plugin = path.join(vault, configDir, "plugins/slides-unleashed/");
        super(settings, { vault, plugin }, registered);
    }

    get vaultName(): string {
        return this.app.vault.getName();
    }

    protected listFiles(): string[] {
        return this.app.vault.getFiles().map((file) => file.path);
    }

    parseYaml(text: string): unknown {
        return parseYaml(text);
    }

    formatDate(value: unknown, format: string): string | null {
        return formatWithMoment(moment, value, format);
    }

    /** Obsidian may not read outside the vault, so it serves the file. */
    async fetchLocalFile(url: string): Promise<Buffer | null> {
        const resource = url.replace("file://", Platform.resourcePathPrefix);
        try {
            const { status, arrayBuffer } = await requestUrl(resource);
            if (status >= 200 && status < 300) return Buffer.from(arrayBuffer);
            console.debug("Cannot read local file", url, status);
        } catch (error) {
            console.debug("Cannot read local file", url, String(error));
        }
        return null;
    }

    notify(message: string, duration?: number): void {
        new Notice(message, duration);
    }

    openFolder(folder: string): void {
        window.open(`file://${folder}`);
    }
}
