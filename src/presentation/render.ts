import path from "node:path";
import type { CompiledDeck } from "../core/compile";
import { toText } from "../core/types";
import { MarkdownEngine, type RenderedSlide } from "../markdown/engine";
import { toHtml } from "../markdown/html";
import {
    type DeckOptions,
    deckOptions,
    nameList,
    revealOptions,
    seconds,
} from "../options";
import { findAsset, isUrl, withCssExtension } from "../platform/assets";
import { readDeckData } from "../platform/deckData";
import type { AssetFolders, SlidesHost } from "../platform/host";
import { toolbarPlace } from "../settings";
import { ALL_LIBRARIES, findLibraries } from "./libraries";
import { type PageContent, renderPage, type SlideGroup } from "./page";

/** Address of the event stream that asks browsers to reload. */
export const LIVE_RELOAD = "/slides-unleashed/live";
/** Address that extensions save their data to. */
export const DECK_DATA = "/slides-unleashed/data";

export interface PageRequest {
    /** For a PDF: without buttons. */
    print?: boolean;
    /** Inside of a note: nothing but the slide. */
    embed?: boolean;
    /** Slides to take pictures of, instead of a note. */
    sample?: string;
}

export interface RenderedPage {
    html: string;
    /** Addresses of pictures, videos and sounds on slides. */
    media: Set<string>;
    /** Other files of the vault that the page needs, by address. */
    files: Map<string, string>;
}

interface RenderedDeck {
    slides: SlideGroup[];
    /** HTML for each slide. Equal ones are the same. */
    overlays: string[];
}

const NOT_IN_NOTES = {
    controls: false,
    progress: false,
    history: false,
    overview: false,
    slideNumber: false,
    keyboard: false,
};

/** Makes the page of a deck, for a server or for an export. */
export class DeckRenderer {
    private readonly engine: MarkdownEngine;
    /** A speaker view loads the same deck several times. */
    private readonly rendered = new WeakMap<CompiledDeck, RenderedDeck>();
    private version: number;

    /**
     * @param base Start of links to files. An exported page has no server, so
     * its links start at the page.
     */
    constructor(
        private readonly host: SlidesHost,
        private readonly base = "/",
        private readonly isExport = false,
    ) {
        this.engine = new MarkdownEngine(host.forSlides(base));
        this.version = host.version;
    }

    /** @param file Path of the deck in the vault. */
    render(
        file: string,
        { print, embed, sample }: PageRequest = {},
    ): RenderedPage {
        this.host.openDeck(file);
        this.forgetLinks();
        const source = sample ?? this.host.readNow(file) ?? "";
        const deck = this.host.decks.compile(file, source.trim(), this.base);
        const options = deckOptions(this.host.settings, deck.properties);
        const { slides, overlays } = this.renderSlides(deck, options);

        const assets = new Assets(this.host, file, this.base);
        for (const folder of themeFolders(deck)) assets.add(folder);
        const scripts = assets.scripts(options.scripts, options.remoteScripts);
        const hasUnknownCode =
            scripts.length > 0 ||
            deck.behaviors.some(({ trusted }) => !trusted);

        const html = renderPage({
            title: toText(options.title),
            base: this.base,
            slides,
            ...styles(deck, options, assets, this.host.folders),
            css: deck.css,
            scripts,
            libraries: hasUnknownCode
                ? ALL_LIBRARIES
                : findLibraries([...slides.flat(), ...overlays].join("\n")),
            mathEngine: options.mathEngine,
            editMode: options.editMode === true && !embed,
            behaviors: this.behaviors(deck, file),
            options: {
                // Decoration outside of a slide would print an empty page.
                pdfMaxPagesPerSlide: 1,
                ...revealOptions(options),
                ...(print ? { controls: false } : {}),
                ...(embed ? NOT_IN_NOTES : {}),
                slidesUnleashed: {
                    base: this.base,
                    math: options.mathEngine,
                    theme: deck.theme?.id ?? null,
                    diagrams: options.diagramRenderer,
                    toolbar: embed ? null : toolbarPlace(options.toolbar),
                    noteSteps: options.noteSteps !== false,
                    transitions: options.transitions !== false,
                    duration: seconds(options.timeForPresentation),
                    ...(sample === undefined
                        ? this.serverOptions(deck, file)
                        : {}),
                    slides: describeSlides(deck, overlays),
                },
            },
        });
        return { html, media: this.engine.media, files: assets.files };
    }

    /** Files have come or gone, so links may lead elsewhere. */
    private forgetLinks(): void {
        if (this.version === this.host.version) return;
        this.version = this.host.version;
        this.engine.clear();
    }

    private renderSlides(
        deck: CompiledDeck,
        options: DeckOptions,
    ): RenderedDeck {
        const known = this.rendered.get(deck);
        if (known) return known;
        // The compiler has already filled in the template of the deck.
        const own: DeckOptions = { ...options, defaultTemplate: null };
        const slides = groupSlides(this.engine.render(deck.markdown, own));
        const html = new Map([["", ""]]);
        const overlays = deck.slides.map(({ overlay }) => {
            // Links and images in overlays work like those on slides.
            const known = html.get(overlay);
            if (known !== undefined) return known;
            const text = toHtml(this.engine.renderPart(overlay, own));
            html.set(overlay, text);
            return text;
        });
        const result = { slides, overlays };
        this.rendered.set(deck, result);
        return result;
    }

    private behaviors(deck: CompiledDeck, file: string) {
        const stored = readDeckData(this.host.locate(file));
        return deck.behaviors.map(
            ({ id, source, options, styles, stores, speaker }) => ({
                setup: toFunction(source),
                settings: {
                    id,
                    options,
                    styles,
                    stores,
                    speaker,
                    data: stores ? stored[id] : null,
                },
            }),
        );
    }

    /** Exported decks have no server and should not show problems. */
    private serverOptions({ diagnostics }: CompiledDeck, path: string) {
        return this.isExport
            ? {}
            : { live: LIVE_RELOAD, data: DECK_DATA, path, diagnostics };
    }
}

/** Finds stylesheets and scripts, and remembers which files they are. */
class Assets {
    /** Files of the vault and of themes, by address without `base`. */
    readonly files = new Map<string, string>();
    private readonly deckFolder: string;

    constructor(
        private readonly host: SlidesHost,
        deck: string,
        private readonly base: string,
    ) {
        this.deckFolder = path.dirname(host.locate(deck));
    }

    /** A folder or file by its path in the vault. */
    add(file: string): void {
        this.files.set(file, this.host.locate(file));
    }

    scripts(own: string | string[], remote: string | string[]): string[] {
        const { scripts } = this.host.folders;
        return [...nameList(own), ...nameList(remote)].map((name) =>
            this.address(name, scripts),
        );
    }

    stylesheet(name: string, folders: string[]): string {
        return this.address(withCssExtension(name), folders);
    }

    /** A name that leads nowhere stays, so that the browser complains. */
    address(name: string, folders: string[]): string {
        if (isUrl(name)) return name;
        const file = findAsset(name, folders, this.deckFolder);
        return this.link(file ? this.register(file) : name);
    }

    /** A file of the vault, which is already known. */
    link(file: string): string {
        return this.base + encodeAddress(file);
    }

    private register(file: string): string {
        const inPlugin = relativeTo(this.host.pluginDirectory, file);
        if (inPlugin !== null) return inPlugin;
        const inVault = relativeTo(this.host.vaultDirectory, file) ?? file;
        this.files.set(inVault, file);
        return inVault;
    }
}

function relativeTo(folder: string, file: string): string | null {
    const relative = path.relative(folder, file);
    const isInside = !relative.startsWith("..") && !path.isAbsolute(relative);
    return isInside ? relative.split(path.sep).join("/") : null;
}

function encodeAddress(file: string): string {
    return encodeURI(file).replace(/[?#]/g, encodeURIComponent);
}

/** A theme of ours has its own stylesheets. Others are one file. */
function styles(
    { theme, stylesheets, limitedStylesheets }: CompiledDeck,
    options: DeckOptions,
    assets: Assets,
    { css, themes, highlight }: AssetFolders,
): Pick<
    PageContent,
    "firstStyle" | "highlight" | "themeStyles" | "stylesheets"
> {
    const themeStyles = [...(limitedStylesheets ?? [])];
    const files = limitedStylesheets ? [] : [...stylesheets];
    // The first one takes the place of Reveal's own theme.
    const ownStyle = theme?.manifest.base ? undefined : themeStyles.shift();
    const ownFile = theme && !theme.manifest.base && files.shift();
    const name = theme ? (theme.manifest.base ?? "white") : options.theme;
    return {
        firstStyle:
            ownStyle === undefined
                ? {
                      address: ownFile
                          ? assets.link(ownFile)
                          : assets.stylesheet(name, themes),
                  }
                : { css: ownStyle },
        highlight: assets.stylesheet(options.highlightTheme, highlight),
        themeStyles,
        stylesheets: [
            ...files.map((file) => assets.link(file)),
            ...[...nameList(options.css), ...nameList(options.remoteCSS)].map(
                (file) => assets.stylesheet(file, css),
            ),
        ],
    };
}

function groupSlides(slides: RenderedSlide[]): SlideGroup[] {
    const groups: SlideGroup[] = [];
    for (const { h, text, notes } of slides) {
        const aside = notes && `<aside class="notes">${toHtml(notes)}</aside>`;
        groups[h] ??= [];
        groups[h].push(toHtml(text) + aside);
    }
    return groups;
}

function themeFolders({ slides, themes }: CompiledDeck): Set<string> {
    const names = new Set(slides.map((slide) => slide.theme));
    return new Set(
        [...names].flatMap((name) => themes.get(name)?.folders ?? []),
    );
}

function describeSlides({ slides }: CompiledDeck, overlays: string[]) {
    return slides.map(({ index, h, v, headings, theme }, position) => ({
        index,
        h,
        v,
        headings,
        overlay: overlays[position],
        theme,
    }));
}

/** `browser() {…}` in an object is a method. Alone it needs `function`. */
function toFunction(source: string): string {
    const isMethod =
        /^(?!async\s*\(|function\b|async function\b)[\w$ ]+\(/.test(source);
    const expression = isMethod ? `({ ${source} }).browser` : source;
    return expression.replace(/<\/script/gi, "<\\/script");
}
