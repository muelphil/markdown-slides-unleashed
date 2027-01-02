import {
    type Menu,
    Notice,
    normalizePath,
    Plugin,
    type TAbstractFile,
    TFile,
    TFolder,
} from "obsidian";
import * as packedFiles from "packed-files";
import type { DeckExtension } from "../core/extensions";
import { DEFAULT_THEME } from "../core/resources/theme";
import { registerAuthoring } from "../editor";
import { noteKind } from "../editor/authoring";
import { createPresentation } from "../editor/newPresentation";
import { ThemePicker } from "../editor/themePicker";
import { ThemePictures } from "../editor/themePictures";
import { isDataFile } from "../platform/deckData";
import { unpackFiles } from "../platform/packedFiles";
import { DeckExporter } from "../presentation/export";
import { SlidesServer } from "../presentation/server";
import { PhoneDialog } from "../remote/phoneDialog";
import { readSettings, type SavedSettings, type Settings } from "../settings";
import { addCommands } from "./commands";
import { followCursor } from "./cursor";
import { ObsidianHost } from "./host";
import { PREVIEW, SlidePreview } from "./preview";
import { SlidesSettingTab } from "./settings/settingTab";
import { renderSlideBlock } from "./slideBlocks";

export class SlidesPlugin extends Plugin {
    declare settings: Settings;
    host: ObsidianHost;
    server: SlidesServer;
    /** The note that the preview shows, or has shown last. */
    deck: TFile | null = null;
    /** Pictures of themes and their parts. */
    readonly pictures = new ThemePictures(
        () => this.host,
        async (markdown) => {
            if (!this.server.running) await this.server.start();
            // Another program may have the port, or another vault.
            if (!this.server.running) throw new Error("No server");
            return this.server.showSample(markdown);
        },
    );

    /** Extensions of other plugins. They outlive a change of settings. */
    private readonly registered: DeckExtension[] = [];
    private settingTab: SlidesSettingTab;
    private exports: Promise<void> = Promise.resolve();

    async onload(): Promise<void> {
        this.settings = await this.loadSettings();
        this.host = this.createHost();
        this.server = new SlidesServer(this.host, this.address);
        this.unpack();

        this.registerView(PREVIEW, (leaf) => new SlidePreview(leaf, this));
        registerAuthoring(this);
        this.registerEditorExtension(
            followCursor((...place) => this.preview?.onCursor(...place)),
        );
        this.registerMarkdownCodeBlockProcessor("slide", (source, element) =>
            renderSlideBlock(this, source, element),
        );
        this.applyEditorColors(this.settings.editorColors);
        this.register(() => this.applyEditorColors(false));

        addCommands(this);
        this.registerEvent(
            this.app.workspace.on("file-menu", (menu, file) =>
                this.addToMenu(menu, file),
            ),
        );
        this.settingTab = new SlidesSettingTab(this.app, this);
        this.addSettingTab(this.settingTab);
        this.app.workspace.onLayoutReady(() => void this.start());

        // Other plugins may have loaded before this one.
        this.app.workspace.trigger("slides-unleashed:ready", this);
    }

    onunload(): void {
        this.pictures.close();
        void this.server.stop();
    }

    /** Later than the start, when Obsidian reports each file as new. */
    private async start(): Promise<void> {
        this.watchFiles();
        if (this.settings.autoStart) await this.server.start();
        // Obsidian has opened the pane again, without its slides.
        if (this.preview?.isEmpty) await this.showPreview();
        // Themes can arrive while Obsidian is closed. Who has turned the server
        // off gets their pictures later.
        if (this.server.running) this.pictures.prepareThemes();
    }

    private watchFiles(): void {
        const { vault } = this.app;
        const changed = () => this.host.changed();
        changed();
        this.registerEvent(vault.on("modify", (file) => this.onModify(file)));
        this.registerEvent(
            vault.on("create", ({ path }) => {
                changed();
                this.onNewFile(path);
            }),
        );
        this.registerEvent(vault.on("delete", changed));
        this.registerEvent(
            vault.on("rename", (file, oldPath) => {
                changed();
                this.host.moveData(oldPath, file.path);
                this.onNewFile(file.path);
            }),
        );
    }

    /** Themes are also copied, cloned or synchronized into their folder. */
    private onNewFile(path: string): void {
        const themes = normalizePath(this.settings.themesDirectory);
        if (path.startsWith(`${themes}/`)) this.pictures.prepareThemes();
    }

    private onModify({ path }: TAbstractFile): void {
        // The page itself has saved it.
        if (isDataFile(path)) return;
        const { decks } = this.host;
        const isShown = this.deck && decks.dependsOn(this.deck.path, path);
        this.host.changed(path);
        this.settingTab.onFileChange(path);
        if (isShown && this.settings.autoReload) this.reload();
    }

    /** Pages in browsers reload, too. */
    private reload(): void {
        this.preview?.reload();
        this.server.reloadBrowsers();
    }

    /**
     * For other plugins. An extension with the id of a built-in one, such as
     * `citation-keys`, takes its place. Returns a function that removes it.
     */
    registerExtension(extension: DeckExtension): () => void {
        const update = () => {
            this.host.decks.invalidate();
            this.preview?.reload();
        };
        this.registered.push(extension);
        update();
        return () => {
            this.registered.remove(extension);
            update();
        };
    }

    // Preview

    get preview(): SlidePreview | null {
        const views = this.app.workspace
            .getLeavesOfType(PREVIEW)
            .map(({ view }) => view);
        // A tab that was never opened has no view of ours yet.
        return views.find((view) => view instanceof SlidePreview) ?? null;
    }

    /** Show the slides of the active note, or load them again. */
    async showOrReload(): Promise<void> {
        const { preview } = this;
        const file = this.activeNote;
        if (!file && (!preview || preview.isEmpty)) {
            new Notice(
                "Open a note to see its slides, or create a new presentation.",
            );
            return;
        }
        if (!preview || preview.isEmpty || (file && file !== this.deck)) {
            await this.showPreview();
            return;
        }
        // Files that Obsidian has not noticed may have changed, too.
        this.host.changed();
        preview.reload();
        void this.app.workspace.revealLeaf(preview.leaf);
    }

    async showPreview(file = this.activeNote): Promise<void> {
        if (!file) return;
        this.deck = file;
        if (this.settings.suggestPictures) this.pictures.prepareDeck(file.path);
        const preview = this.preview ?? (await this.openPreview());
        preview?.show(this.server.addressOf(file.path));
        if (preview) await this.app.workspace.revealLeaf(preview.leaf);
    }

    private async openPreview(): Promise<SlidePreview | null> {
        const { workspace } = this.app;
        const { paneMode } = this.settings;
        const isInSidebar = paneMode === "sidebar";
        const leaf = isInSidebar
            ? workspace.getRightLeaf(true)
            : workspace.getLeaf(paneMode);
        await leaf?.setViewState({ type: PREVIEW, active: isInSidebar });
        return this.preview;
    }

    /** Whether the preview shows the slides of this note. */
    isShown(path: string): boolean {
        return this.deck?.path === path && this.preview !== null;
    }

    get activeNote(): TFile | null {
        const file = this.app.workspace.getActiveFile();
        return file?.extension === "md" ? file : null;
    }

    /**
     * The note that commands for slides mean. When the open one is no deck, it
     * is that in the preview, which stays while you look at other notes.
     */
    get chosenDeck(): TFile | null {
        const note = this.activeNote;
        if (note && this.isDeck(note)) return note;
        return (this.preview && this.deck) ?? note;
    }

    private isDeck({ path }: TFile): boolean {
        const text = this.host.readFile(path) ?? "";
        return noteKind(path, text, this.settings) === "deck";
    }

    newPresentation(folder?: TFolder): void {
        const theme = this.settings.theme || DEFAULT_THEME;
        createPresentation(this.app, theme, folder).then(
            () => this.showPreview(),
            (error: unknown) => {
                new Notice(
                    `Cannot create the presentation. ${describe(error)}`,
                );
            },
        );
    }

    private addToMenu(menu: Menu, file: TAbstractFile): void {
        if (file instanceof TFolder) {
            menu.addItem((item) =>
                item
                    .setSection("action-primary")
                    .setIcon("presentation")
                    .setTitle("New presentation")
                    .onClick(() => this.newPresentation(file)),
            );
        } else if (file instanceof TFile && file.extension === "md") {
            menu.addItem((item) =>
                item
                    .setSection("open")
                    .setIcon("presentation")
                    .setTitle("Show slides")
                    .onClick(() => void this.showPreview(file)),
            );
        }
    }

    // What can be done with a deck

    chooseTheme(file: TFile | null = this.deck): void {
        if (file) new ThemePicker(this.app, this, file).open();
    }

    /** Opens windows at the slide that the preview shows. */
    async withPreview(
        deck: TFile,
        run: (preview: SlidePreview) => void,
    ): Promise<void> {
        if (deck !== this.deck || !this.preview || this.preview.isEmpty) {
            await this.showPreview(deck);
        }
        if (this.preview) run(this.preview);
    }

    async printDeck(deck: TFile): Promise<void> {
        await this.server.start();
        const address = this.server.addressOf(deck.path);
        window.open(`${address}?print-pdf`);
    }

    /** One after the other, because they can have the same folder. */
    exportDeck(deck: TFile): Promise<void> {
        this.exports = this.exports.then(async () => {
            const progress = new Notice(`Exporting “${deck.basename}”…`, 0);
            try {
                await new DeckExporter(this.host).export(deck.path);
            } catch (error) {
                console.error("Slides Unleashed: cannot export", error);
                new Notice(
                    `Cannot export “${deck.basename}”. ${describe(error)}`,
                );
            } finally {
                progress.hide();
            }
        });
        return this.exports;
    }

    get hasPhoneRemote(): boolean {
        return this.server.hasPhoneRemote;
    }

    /** Show a code, until a phone has used it. */
    async connectPhone(): Promise<void> {
        const { server } = this;
        await server.start();
        const links = await server.invitePhone();
        if (links.length === 0) {
            new Notice("This computer is not in a network");
            return;
        }
        const dialog = new PhoneDialog(this.app, links);
        server.onPhone = (connected) => {
            if (!connected) return;
            dialog.close();
            new Notice("Phone connected");
        };
        dialog.onClose = () => {
            server.onPhone = null;
        };
        dialog.open();
    }

    async onThemesInstalled(themesDirectory: string): Promise<void> {
        if (!this.settings.themesDirectory) {
            await this.change({ themesDirectory });
            return;
        }
        this.host.changed();
        this.preview?.reload();
    }

    // Settings

    change(changes: Partial<Settings>): Promise<void> {
        return this.update({ ...this.settings, ...changes });
    }

    async update(settings: Settings): Promise<void> {
        const before = String(this.address);
        const hasNewThemes =
            settings.themesDirectory !== this.settings.themesDirectory;
        this.settings = settings;
        this.applyEditorColors(settings.editorColors);
        await this.saveData(settings);

        this.host = this.createHost();
        if (String(this.address) === before) this.server.use(this.host);
        else {
            await this.server.stop();
            this.server = new SlidesServer(this.host, this.address);
            if (settings.autoStart) await this.server.start();
            if (this.deck) {
                this.preview?.show(this.server.addressOf(this.deck.path));
            }
        }
        this.preview?.reload();
        if (hasNewThemes) this.pictures.prepareThemes();
    }

    private createHost(): ObsidianHost {
        return new ObsidianHost(this.app, this.settings, this.registered);
    }

    private get address(): URL {
        const { host, port } = this.settings;
        const address = `http://${host || "localhost"}:${Number(port) || 3000}`;
        return new URL(
            URL.canParse(address) ? address : "http://localhost:3000",
        );
    }

    private async loadSettings(): Promise<Settings> {
        return readSettings((await this.loadData()) as SavedSettings | null);
    }

    private applyEditorColors(isColorful: boolean): void {
        activeDocument.body.toggleClass("se-colorful", isColorful);
    }

    private unpack(): void {
        try {
            unpackFiles(this.host.pluginDirectory, packedFiles);
        } catch (error) {
            console.error(
                "Slides Unleashed: cannot write the plugin files",
                error,
            );
            new Notice(
                `Slides Unleashed could not write its files, so slides may not show. The plugin folder may be read-only or in use by another program. Restart Obsidian to try again. (${describe(error)})`,
                0,
            );
        }
    }
}

function describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
