import path from "node:path";
import { type App, Modal, normalizePath, Setting, type TFile } from "obsidian";
import type { CompiledDeck } from "../core/compile";
import { MAIN_COLORS, mainColors, switchTheme } from "../core/resources/colors";
import type { Theme } from "../core/resources/theme";
import { type Dict, isDict, toText } from "../core/types";
import type { SlidesPlugin } from "../obsidian/plugin";

const LABELS = { primary: "Primary color", secondary: "Secondary color" };

/** Shows all themes with a picture, and changes the note at once. */
export class ThemePicker extends Modal {
    /** A new theme brings its own colors. */
    private resetsColors = true;
    private list: HTMLElement | null = null;

    constructor(
        app: App,
        private readonly plugin: SlidesPlugin,
        private readonly file: TFile,
    ) {
        super(app);
    }

    override onOpen(): void {
        this.setTitle("Choose theme");
        this.modalEl.addClass("slides-unleashed-themes");
        void this.show();
    }

    private async show(): Promise<void> {
        const deck = await this.compile();
        const scrolled = this.list?.scrollTop ?? 0;
        this.contentEl.empty();
        this.showColors(deck);
        const list = this.contentEl.createDiv("slides-unleashed-theme-list");
        for (const name of deck.themes.names()) {
            const theme = deck.themes.get(name);
            if (theme) this.showTheme(list, theme, deck.theme);
        }
        list.scrollTop = scrolled;
        this.list = list;
    }

    private async compile(): Promise<CompiledDeck> {
        const text = await this.app.vault.read(this.file);
        return this.plugin.host.decks.compile(this.file.path, text);
    }

    private showTheme(list: HTMLElement, theme: Theme, current: Theme): void {
        const isCurrent = theme.id === current?.id;
        const card = list.createEl("button", {
            cls: "slides-unleashed-theme",
            attr: { "aria-pressed": String(isCurrent) },
        });
        const picture = this.pictureOf(theme);
        if (picture) {
            card.createEl("img", {
                attr: {
                    src: picture,
                    alt: "",
                },
            });
        } else this.showSwatch(card, theme);
        if (!picture) void this.replaceSwatch(card, theme);
        card.createEl("strong", { text: theme.name });
        card.createSpan({ text: toText(theme.manifest.description) });
        card.addEventListener("click", () => {
            void this.change((properties) =>
                switchTheme(
                    properties,
                    current,
                    theme,
                    this.resetsColors && !isCurrent,
                ),
            );
        });
    }

    /** Built-in themes are in the plugin's folder, others in the vault. */
    private pictureOf(theme: Theme): string | null {
        const host = this.plugin.host;
        const file = this.plugin.pictures.ownOf(theme);
        if (!file) return null;
        const inVault = path.relative(host.vaultDirectory, host.locate(file));
        const { adapter } = this.app.vault;
        return adapter.getResourcePath(normalizePath(inVault));
    }

    /** A theme that came without a picture gets one, which takes a moment. */
    private async replaceSwatch(card: HTMLElement, theme: Theme) {
        const src = await this.plugin.pictures.get(theme, "theme");
        if (!src) return;
        card.querySelector(".slides-unleashed-theme-swatch")?.replaceWith(
            createEl("img", { attr: { src, alt: "" } }),
        );
    }

    /** Until there is a picture, a theme shows its two colors. */
    private showSwatch(card: HTMLElement, theme: Theme): void {
        const swatch = card.createDiv("slides-unleashed-theme-swatch");
        for (const color of Object.values(mainColors(theme))) {
            swatch.createDiv().style.background = color;
        }
    }

    private showColors({ properties, theme }: CompiledDeck): void {
        const defaults = mainColors(theme);
        const row = this.contentEl.createDiv("slides-unleashed-theme-colors");
        const vars = isDict(properties.vars) ? properties.vars : {};
        for (const name of MAIN_COLORS) {
            const standard = defaults[name];
            if (!standard) continue;
            const value = toText(vars[name] ?? properties[name]) || standard;
            const setting = new Setting(row).setName(LABELS[name]);
            setting.addColorPicker((picker) =>
                picker.setValue(value).onChange((color) => {
                    void this.write((values) => {
                        values[name] = color;
                    });
                }),
            );
            setting.addExtraButton((button) =>
                button
                    .setIcon("rotate-ccw")
                    .setTooltip("Color of the theme")
                    .onClick(
                        () => void this.change(() => ({ [name]: standard })),
                    ),
            );
        }
        new Setting(row)
            .setClass("slides-unleashed-theme-reset")
            .setName("Reset colors when changing theme")
            .setTooltip("Turn off to keep these colors when you choose a theme")
            .addToggle((toggle) =>
                toggle.setValue(this.resetsColors).onChange((value) => {
                    this.resetsColors = value;
                }),
            );
    }

    private async change(next: (properties: Dict) => Dict): Promise<void> {
        await this.write((properties) => {
            for (const [key, value] of Object.entries(next(properties))) {
                if (value === undefined) delete properties[key];
                else properties[key] = value;
            }
        });
        await this.show();
    }

    private write(change: (properties: Dict) => void): Promise<void> {
        return this.app.fileManager.processFrontMatter(this.file, change);
    }
}
