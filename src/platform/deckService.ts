import { type CompiledDeck, compileDeck } from "../core/compile";
import type { SlideInfo } from "../core/deck/renderer";
import { withoutLastSeparator } from "../core/deck/split";
import type { DeckExtension, ExtensionChoices } from "../core/extensions";
import { splitFrontmatter } from "../core/resources/frontmatter";
import { DEFAULT_THEME } from "../core/resources/theme";
import type { CompilerSettings } from "../core/types";
import { deckOptions } from "../options";
import type { Settings } from "../settings";
import {
    builtinScripts,
    type InstalledExtension,
    type LoadResult,
    loadExtensions,
} from "./extensionLoader";
import type { SlidesHost } from "./host";

export interface CompiledNote extends CompiledDeck {
    /** Lines that the properties take up above the Markdown. */
    firstLine: number;
}

interface CachedNote {
    key: string;
    deck: CompiledNote;
}

/** The editor can be ahead of the file, which the preview shows. */
const KEPT = 2;

/** The file and the editor may differ in empty lines at the end. */
function keyOf(text: string, base: string): string {
    return [base, text.trimEnd()].join("\0");
}

/** Compiles notes for the preview, export and editor, and keeps the latest. */
export class DeckService {
    private installed: LoadResult | null = null;
    private builtin: InstalledExtension[] | null = null;
    /** The latest results of each note. */
    private readonly cached = new Map<string, CachedNote[]>();
    /** Files that each note was made of, also when its results are gone. */
    private readonly dependencies = new Map<string, ReadonlySet<string>>();

    constructor(private readonly host: SlidesHost) {}

    /**
     * Forget results, because a template, theme or included note changed. A
     * note that was saved still has the results of its text.
     */
    invalidate(path?: string): void {
        for (const [note, results] of this.cached) {
            const isOwn = note === path;
            const kept = results.filter(
                ({ deck }) => isOwn && !deck.dependencies.has(note),
            );
            if (kept.length > 0) this.cached.set(note, kept);
            else this.cached.delete(note);
        }
        if (path === undefined || path.endsWith(".js")) {
            this.installed = null;
            this.builtin = null;
        }
    }

    private builtins(): InstalledExtension[] {
        this.builtin ??= builtinScripts(this.host);
        return this.builtin;
    }

    /**
     * Built-in extensions, enabled scripts from the vault, and what other
     * plugins add. A later one takes the place of an earlier one.
     */
    private extensions(): DeckExtension[] {
        const { extensionsDirectory, extensions } = this.host.settings;
        if (!this.installed) {
            this.installed = loadExtensions(
                this.host,
                extensionsDirectory,
                extensions,
            );
            for (const { path, message } of this.installed.errors) {
                this.host.notify(`Cannot load extension ${path}: ${message}`);
            }
        }
        const all: DeckExtension[] = [
            ...this.builtins(),
            ...this.installed.extensions,
            ...this.host.registered,
        ];
        return [...new Map(all.map((item) => [item.id, item])).values()];
    }

    /** Names of installed themes, for `theme: …`. */
    themeNames(): string[] {
        // An empty deck knows everything that decks can use.
        return this.compile("Settings.md", "").themes.names();
    }

    /** Whether a change to a file can change a compiled note. */
    dependsOn(deck: string, file: string): boolean {
        const { themesDirectory, assetsDirectory, extensionsDirectory } =
            this.host.settings;
        return (
            deck === file ||
            this.dependencies.get(deck)?.has(file) === true ||
            [themesDirectory, assetsDirectory, extensionsDirectory].some(
                (folder) => folder !== "" && file.startsWith(`${folder}/`),
            )
        );
    }

    /** @param base Prefix of links to vault files: `/`, or empty in exports. */
    compile(path: string, text: string, base = "/"): CompiledNote {
        const known = this.find(path, text, base);
        if (known) return known;
        const { properties, body, offset } = splitFrontmatter(text, (yaml) =>
            this.host.parseYaml(yaml),
        );
        const { settings } = this.host;
        const deck: CompiledNote = {
            ...compileDeck({
                path,
                markdown: withoutLastSeparator(
                    body,
                    deckOptions(settings, properties),
                ),
                properties,
                base,
                host: this.host,
                settings: compilerSettings(settings),
                separators: (merged) => deckOptions(settings, merged),
                extensions: this.extensions(),
                choices: this.choices(),
            }),
            firstLine: text.slice(0, offset).split("\n").length - 1,
        };
        const results = [
            { key: keyOf(text, base), deck },
            ...(this.cached.get(path) ?? []).slice(0, KEPT - 1),
        ];
        this.cached.set(path, results);
        // Of all of them: an editor is empty for a moment when it gets another
        // note, and that must not hide what the note includes.
        this.dependencies.set(
            path,
            new Set(results.flatMap(({ deck }) => [...deck.dependencies])),
        );
        return deck;
    }

    /** The deck as it is saved. */
    open(path: string): CompiledNote {
        return this.compile(path, this.host.readFile(path) ?? "");
    }

    /** The result for this text, if it was compiled before. */
    find(path: string, text: string, base = "/"): CompiledNote | undefined {
        const key = keyOf(text, base);
        return this.cached.get(path)?.find((result) => result.key === key)
            ?.deck;
    }

    private choices(): ExtensionChoices {
        const { extensions, extensionOptions } = this.host.settings;
        // Those of other plugins are on from the start.
        const added = this.host.registered.map(({ id }) => [id, true] as const);
        return {
            enabled: { ...Object.fromEntries(added), ...extensions },
            options: extensionOptions,
            trusted: this.builtins().map(({ id }) => id),
        };
    }
}

function compilerSettings(settings: Settings): CompilerSettings {
    return {
        defaultTheme: settings.theme || DEFAULT_THEME,
        themesDirectory: settings.themesDirectory,
        componentsDirectory: settings.componentsDirectory,
        defaultsFile: settings.defaultsFile,
        citationsDirectory: settings.citationsDirectory,
        deckDefaults: {
            showGrid: settings.showGrid,
            footnotes: {
                numbering: settings.footnoteNumbering,
                footer: settings.footnoteFooter,
            },
            citations: {
                style: settings.citationStyle,
                authors: settings.referenceAuthors,
            },
        },
        liquidTags: settings.liquidTags,
        dateFormat: settings.dateFormat,
    };
}

/** 0-based line in the note where a slide starts, and the reverse. */
export function lineOfSlide(
    deck: CompiledNote,
    h: number,
    v: number,
): number | null {
    const slide = deck.slides.find((item) => item.h === h && item.v === v);
    return slide ? Math.max(0, slide.line + deck.firstLine) : null;
}

/** The slide with a line of a note that the deck includes. */
export function slideInNote(
    deck: CompiledNote,
    path: string,
    line: number,
): SlideInfo | undefined {
    const parts = deck.slides.flatMap((slide) =>
        slide.origins
            .filter((origin) => origin.path === path)
            .map((origin) => ({ slide, line: origin.line })),
    );
    // A note can be included in parts, and in any order.
    const above = parts.filter((part) => part.line <= line);
    const nearest = Math.max(...above.map((part) => part.line));
    return (above.find((part) => part.line === nearest) ?? parts[0])?.slide;
}

export function slideAtLine(
    deck: CompiledNote,
    line: number,
): SlideInfo | undefined {
    const target = line - deck.firstLine;
    const best = deck.slides.findLast((slide) => slide.line <= target);
    // Slides from one include share a line. Show the first of them.
    return best
        ? deck.slides.find((slide) => slide.line === best.line)
        : deck.slides[0];
}
