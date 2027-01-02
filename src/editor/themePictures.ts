import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { type SampleKind, samplesOf } from "../core/authoring/samples";
import type { Theme } from "../core/resources/theme";
import type { SlidesHost } from "../platform/host";
import {
    arrange,
    NO_TRANSITIONS,
    type Picture,
    ready,
    show,
    view,
} from "../platform/slidePictures";
import { HiddenWindow } from "./hiddenWindow";

/** What there are pictures of. `theme` is one picture of four slides. */
export type PictureKind = SampleKind | "theme";

type Pictures = ReadonlyMap<string, string>;

interface Work {
    key: string;
    /** When the files of the theme were looked at. */
    checked: number;
    /** What can be shown now, which may be from before a change. */
    shown: Pictures | null;
    loaded: Promise<Pictures>;
    /** New ones, when those in the folder are missing or old. */
    made: Promise<Pictures> | null;
}

interface Deck {
    names: string[];
    markdown: string;
}

/** In the plugin's folder. Updates leave it alone. */
const FOLDER = "previews";
const KEY = "key.txt";
/** What a theme can bring itself. */
const OWN = ["webp", "png", "jpg"].map((type) => `preview.${type}`);
const TEST_DECK = "skills/create-theme/test-deck.md";
/** Small pictures have a third of the size of a slide. */
const SCALE = 0.3;
const LIMIT = 40_000;
const SETTLED = 2000;
/** Larger files are fonts and photos, where the size says enough. */
const TEXT = 100_000;
/** Nobody waits for these, so they stay out of the way at first. */
const PAUSE = 3000;

/**
 * Pictures of themes, and of their templates and components. They are made once
 * and kept. After the theme has changed, the old ones stay until there are new
 * ones.
 */
export class ThemePictures {
    private readonly works = new Map<string, Work>();
    private queue: Promise<unknown> = Promise.resolve();
    private current: HiddenWindow | null = null;
    private isClosed = false;
    private timer = 0;
    private themesTimer = 0;
    private readonly contents = new Map<string, [string, string]>();

    constructor(
        private readonly host: () => SlidesHost,
        /** Puts slides on the preview server, and returns their address. */
        private readonly publish: (markdown: string) => Promise<string>,
    ) {}

    /** Address of a picture, or null when there is none. */
    async get(
        theme: Theme,
        kind: PictureKind,
        name: string = kind,
    ): Promise<string | null> {
        const work = this.workOn(theme, kind);
        const pictures = await work.loaded;
        return pictures.get(name) ?? (await work.made)?.get(name) ?? null;
    }

    /** The same without waiting, for pictures that were used before. */
    peek(theme: Theme, kind: PictureKind, name: string): string | null {
        return this.workOn(theme, kind).shown?.get(name) ?? null;
    }

    /** Make the pictures for writing a deck before its author needs them. */
    prepareDeck(path: string): void {
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => {
            const host = this.host();
            const text = host.readFile(path);
            if (this.isClosed || text === null) return;
            const { theme } = host.decks.compile(path, text);
            if (!theme) return;
            this.workOn(theme, "templates");
            this.workOn(theme, "components");
        }, PAUSE);
    }

    /** The picture in the folder of a theme, if it has one. */
    ownOf(theme: Theme): string | null {
        const host = this.host();
        return (
            OWN.map((name) => `${theme.folders[0]}/${name}`).find(
                (file) => host.readFile(file) !== null,
            ) ?? null
        );
    }

    /**
     * Make the pictures of new themes before somebody looks for them. The pause
     * starts again with each call, because a theme arrives file by file.
     */
    prepareThemes(pause = PAUSE): void {
        window.clearTimeout(this.themesTimer);
        this.themesTimer = window.setTimeout(() => {
            if (this.isClosed) return;
            const { themes } = this.host().decks.compile("Sample.md", "");
            for (const name of themes.names()) {
                const theme = themes.get(name);
                if (theme && !this.ownOf(theme)) this.workOn(theme, "theme");
            }
        }, pause);
    }

    /** The plugin is turned off. */
    close(): void {
        this.isClosed = true;
        window.clearTimeout(this.timer);
        window.clearTimeout(this.themesTimer);
        this.current?.close();
    }

    private workOn(theme: Theme, kind: PictureKind): Work {
        const id = `${theme.id}/${kind}`;
        const known = this.works.get(id);
        // Every suggestion asks, and many at the same time.
        if (known && Date.now() - known.checked < SETTLED) return known;
        const key = this.keyOf(theme, kind);
        if (known?.key === key) {
            known.checked = Date.now();
            return known;
        }
        const folder = path.join(
            this.host().pluginDirectory,
            FOLDER,
            theme.id.replace(/[^\w.-]/g, "_"),
            kind,
        );
        const work: Work = {
            key,
            checked: Date.now(),
            shown: known?.shown ?? null,
            loaded: Promise.resolve(new Map()),
            made: null,
        };
        work.loaded = this.load(folder).then((stored) => {
            work.shown = stored?.pictures ?? work.shown;
            if (stored?.key !== key) {
                work.made = this.enqueue(() =>
                    this.make(theme, kind, folder, key),
                ).then(
                    (pictures) => {
                        work.shown = pictures;
                        work.loaded = Promise.resolve(pictures);
                        return pictures;
                    },
                    (error: unknown) => {
                        // Names and descriptions are enough to go on.
                        console.warn(
                            `Slides Unleashed: no pictures of ${id}`,
                            error,
                        );
                        return new Map<string, string>();
                    },
                );
            }
            return work.shown ?? new Map<string, string>();
        });
        this.works.set(id, work);
        return work;
    }

    /** One after the other, because each opens a window. */
    private enqueue<T>(task: () => Promise<T>): Promise<T> {
        const result = this.queue.then(task);
        this.queue = result.catch(() => {});
        return result;
    }

    /** Changes with the files that the pictures depend on. */
    private keyOf(theme: Theme, kind: PictureKind): string {
        const host = this.host();
        const { componentsDirectory } = host.settings;
        const folders = [
            ...theme.folders,
            ...(kind === "components" && componentsDirectory
                ? [componentsDirectory]
                : []),
        ].map((folder) => `${folder}/`);
        const hash = createHash("sha1");
        const version = path.join(host.pluginDirectory, "distVersion.json");
        if (existsSync(version)) hash.update(readFileSync(version));
        // Obsidian lists them in another order after each start.
        const files = [...host.files(), ...host.builtinThemes()].sort();
        for (const file of files) {
            if (!folders.some((folder) => file.startsWith(folder))) continue;
            hash.update(`${file} ${this.contentOf(host.locate(file))}\n`);
        }
        return hash.digest("hex");
    }

    /**
     * Changes with the content of a file. Its date is not enough: programs that
     * synchronize a vault change it, too.
     */
    private contentOf(file: string): string {
        const stats = statSync(file, { throwIfNoEntry: false });
        if (!stats?.isFile()) return "";
        if (stats.size > TEXT) return String(stats.size);
        const state = `${stats.mtimeMs} ${stats.size}`;
        const [known, content] = this.contents.get(file) ?? [];
        if (known === state && content) return content;
        const hash = createHash("sha1").update(readFileSync(file));
        const result = hash.digest("hex");
        this.contents.set(file, [state, result]);
        return result;
    }

    private async load(
        folder: string,
    ): Promise<{ key: string; pictures: Pictures } | null> {
        try {
            const key = await readFile(path.join(folder, KEY), "utf-8");
            const files = (await readdir(folder)).filter((file) =>
                file.endsWith(".webp"),
            );
            const pictures = new Map(
                await Promise.all(
                    files.map(
                        async (file): Promise<[string, string]> => [
                            decodeURIComponent(file.slice(0, -".webp".length)),
                            toUrl(await readFile(path.join(folder, file))),
                        ],
                    ),
                ),
            );
            return { key, pictures };
        } catch {
            return null;
        }
    }

    private async make(
        theme: Theme,
        kind: PictureKind,
        folder: string,
        key: string,
    ): Promise<Pictures> {
        if (this.isClosed) return new Map();
        const deck = this.deckOf(theme, kind);
        if (deck.names.length === 0) return new Map();
        const url = await this.publish(deck.markdown);
        const page = await HiddenWindow.open(url);
        this.current = page;
        let timer = 0;
        try {
            const pictures = await Promise.race([
                takeSamples(page, deck.names, kind),
                new Promise<never>((_, reject) => {
                    timer = window.setTimeout(
                        () => reject(new Error("It takes too long")),
                        LIMIT,
                    );
                }),
            ]);
            await rm(folder, { recursive: true, force: true });
            await mkdir(folder, { recursive: true });
            for (const [name, data] of pictures) {
                const file = `${encodeURIComponent(name)}.webp`;
                await writeFile(path.join(folder, file), data);
            }
            // Last, so that what was interrupted is made again.
            await writeFile(path.join(folder, KEY), key);
            return new Map(
                [...pictures].map(([name, data]) => [name, toUrl(data)]),
            );
        } finally {
            window.clearTimeout(timer);
            this.current = null;
            page.close();
        }
    }

    private deckOf(theme: Theme, kind: PictureKind): Deck {
        const host = this.host();
        const head = `---\ntheme: ${JSON.stringify(theme.id)}\n`;
        if (kind === "theme") {
            const file = path.join(host.pluginDirectory, TEST_DECK);
            const text = readFileSync(file, "utf-8");
            return {
                names: Array.from({ length: 4 }, (_, index) => String(index)),
                markdown: text.replace(/^---\r?\n/, head),
            };
        }
        const deck = host.decks.compile("Sample.md", `${head}---\n`);
        return samplesOf(deck, theme, kind);
    }
}

async function takeSamples(
    page: HiddenWindow,
    names: string[],
    kind: PictureKind,
): Promise<Map<string, Buffer>> {
    await view(page, 1600, 900);
    await ready(page);
    await page.evaluate(NO_TRANSITIONS);
    if (kind === "theme") {
        const slides: Picture[] = [];
        for (const [index] of names.entries()) {
            await page.evaluate(show(index + 1));
            slides.push({ number: index + 1, data: await page.picture() });
        }
        await arrange(page, slides, { columns: 2, width: 960 });
        return new Map([[kind, await page.picture("webp")]]);
    }
    const pictures = new Map<string, Buffer>();
    await view(page, 1600, 900, SCALE);
    for (const [index, name] of names.entries()) {
        await page.evaluate(show(index + 1, 60));
        pictures.set(name, await page.picture("webp"));
    }
    return pictures;
}

function toUrl(data: Buffer): string {
    return `data:image/webp;base64,${data.toString("base64")}`;
}
