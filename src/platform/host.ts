import type { Buffer } from "node:buffer";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DeckExtension } from "../core/extensions";
import { splitFrontmatter } from "../core/resources/frontmatter";
import { extractSection } from "../core/resources/sections";
import type { ResourceHost, SourceFile } from "../core/types";
import type { MarkdownHost } from "../markdown/types";
import type { Settings } from "../settings";
import { findStylesheet, isUrl } from "./assets";
import { moveDeckData } from "./deckData";
import { DeckService } from "./deckService";
import { FileLookup } from "./lookup";
import { loadModule } from "./modules";

/** Where themes of the plugin are, on disk and in addresses. */
export const BUILTIN_THEMES = "builtin-themes";

export interface HostPaths {
    /** Folder that contains all notes. */
    vault: string;
    /** Folder with Reveal, its plugins and the built-in themes. */
    plugin: string;
}

/** Where names of stylesheets and scripts are looked up, the best first. */
export interface AssetFolders {
    css: string[];
    themes: string[];
    highlight: string[];
    scripts: string[];
}

/**
 * What compiling, rendering, serving and exporting need from their
 * surroundings. Obsidian and the command line each supply the abstract members.
 */
export abstract class SlidesHost implements ResourceHost {
    readonly decks: DeckService;
    readonly vaultDirectory: string;
    readonly pluginDirectory: string;
    readonly folders: AssetFolders;

    /** What was read from the vault and the plugin, until it changes. */
    private readonly texts = new Map<string, string | null>();
    private readonly lookup: FileLookup;
    private readonly pluginIndex = new Map<string, SourceFile[]>();
    private themeFiles: string[] | null = null;
    private generation = 0;

    constructor(
        readonly settings: Settings,
        { vault, plugin }: HostPaths,
        /** Extensions of other plugins. The list can grow. */
        readonly registered: DeckExtension[] = [],
    ) {
        this.vaultDirectory = vault;
        this.pluginDirectory = plugin;
        this.folders = assetFolders(vault, plugin, settings.assetsDirectory);
        this.lookup = new FileLookup(
            () => this.listFiles(),
            settings.exportDirectory.split("/").filter(Boolean).join("/"),
        );
        this.decks = new DeckService(this);
    }

    /** Vault-relative paths with forward slashes. */
    protected abstract listFiles(): string[];
    abstract parseYaml(text: string): unknown;
    abstract formatDate(value: unknown, format: string): string | null;
    /** Content of a `file://` URL outside the vault, or null. */
    abstract fetchLocalFile(url: string): Promise<Buffer | null>;
    abstract notify(message: string, duration?: number): void;
    /** Show an exported deck to the user. */
    abstract openFolder(folder: string): void;
    abstract get vaultName(): string;

    /** Folder for exported decks. */
    get exportDirectory(): string {
        return path.join(this.vaultDirectory, this.settings.exportDirectory);
    }

    /** Put all decks into one folder, instead of one folder for each. */
    get sharedExport(): boolean {
        return false;
    }

    files(): string[] {
        return this.lookup.files();
    }

    /** Changes when links can lead to other files than before. */
    get version(): number {
        return this.generation;
    }

    /**
     * Forget what was read. Without a path, files may also have come or gone.
     */
    changed(path?: string): void {
        if (path === undefined) {
            this.texts.clear();
            this.lookup.clear();
            this.pluginIndex.clear();
            this.themeFiles = null;
            this.generation++;
        } else {
            this.texts.delete(path);
        }
        this.decks.invalidate(path);
    }

    /** Called before the page of a deck is made. */
    openDeck(_deck: string): void {}

    /** Of files with the same name, links mean the one in this folder. */
    protected preferFolder(folder: string): void {
        if (this.lookup.prefer(folder)) this.generation++;
    }

    /** Vault path of the file that a link means. */
    findFile(link: string): string | null {
        return this.lookup.find(link);
    }

    readFile(relativePath: string): string | null {
        let text = this.texts.get(relativePath);
        if (text === undefined) {
            text = this.readNow(relativePath);
            this.texts.set(relativePath, text);
        }
        return text;
    }

    /** Also what Obsidian has not noticed yet. */
    readNow(relativePath: string): string | null {
        try {
            return readFileSync(this.locate(relativePath), "utf-8");
        } catch {
            return null;
        }
    }

    /** Built-in themes are used like files of the vault, but are elsewhere. */
    locate(relativePath: string): string {
        const isBuiltin = relativePath.startsWith(`${BUILTIN_THEMES}/`);
        return path.join(
            isBuiltin ? this.pluginDirectory : this.vaultDirectory,
            relativePath,
        );
    }

    /**
     * What slides need to find files.
     * @param base Start of links to files of the vault: `/`, or `../` and the
     * like in an exported page.
     */
    forSlides(base: string): MarkdownHost {
        return {
            vaultName: this.vaultName,
            findMediaFile: (link) => {
                const file = this.findFile(link);
                return file && base + file;
            },
            parseFile: (link, heading) => this.readNote(link, heading),
            parseYaml: (text) => this.parseYaml(text),
        };
    }

    /** Text of a note without its properties, or of the section in it. */
    private readNote(link: string, heading: string | null): string | null {
        const file = this.findFile(link);
        const text = file && this.readFile(file);
        if (typeof text !== "string") return null;
        const { body } = splitFrontmatter(text, () => null);
        return heading === null ? body : extractSection(body, heading);
    }

    /** A deck has another path, so what extensions saved goes there too. */
    moveData(from: string, to: string): void {
        if (from.endsWith(".md")) {
            moveDeckData(this.locate(from), this.locate(to));
        }
    }

    builtins(): SourceFile[] {
        return this.pluginFiles("components", ".md");
    }

    builtinScripts(): string[] {
        return this.pluginFiles("extensions", ".js").map(({ path }) => path);
    }

    loadScript(vaultPath: string): unknown {
        return loadModule(path.resolve(this.vaultDirectory, vaultPath));
    }

    builtinThemes(): string[] {
        this.themeFiles ??= this.listPlugin(BUILTIN_THEMES).map(
            (file) => `${BUILTIN_THEMES}/${file}`,
        );
        return this.themeFiles;
    }

    hasStylesheet(name: string, deck: string): boolean {
        if (isUrl(name)) return true;
        const folder = path.dirname(this.locate(deck));
        return findStylesheet(name, this.folders.themes, folder) !== null;
    }

    /** Files in the plugin's own folder, as vault paths. */
    private pluginFiles(folder: string, extension: string): SourceFile[] {
        const known = this.pluginIndex.get(folder);
        if (known) return known;
        const root = path.join(this.pluginDirectory, folder);
        const link = path
            .relative(this.vaultDirectory, root)
            .split(path.sep)
            .join("/");
        const files = this.listPlugin(folder)
            .filter((name) => name.endsWith(extension))
            .map((name) => ({
                path: `${link}/${name}`,
                text: readFileSync(path.join(root, name), "utf-8"),
            }));
        this.pluginIndex.set(folder, files);
        return files;
    }

    private listPlugin(folder: string): string[] {
        try {
            return readdirSync(path.join(this.pluginDirectory, folder), {
                recursive: true,
                encoding: "utf-8",
            }).map((name) => name.split(path.sep).join("/"));
        } catch {
            this.notify(`The plugin has no “${folder}” folder. Reinstall it`);
            return [];
        }
    }
}

function assetFolders(
    vault: string,
    plugin: string,
    assets: string,
): AssetFolders {
    const own = (folder: string) =>
        assets ? [path.join(vault, assets, folder)] : [];
    const layouts = path.join(plugin, "css");
    return {
        css: [...own("css"), layouts],
        themes: [...own("css"), layouts, path.join(plugin, "dist", "theme")],
        highlight: [...own("css"), path.join(plugin, "plugin", "highlight")],
        scripts: own("js"),
    };
}
