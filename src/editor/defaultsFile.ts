import { Modal, normalizePath, Setting, TFile } from "obsidian";
import type { SlidesPlugin } from "../obsidian/plugin";
import { makeFolder } from "./installTheme";
import { fileOpener } from "./openFile";

const TEXT = `The properties of this note apply to all presentations. Themes and decks override them.

[All properties](https://muelphil.github.io/markdown-slides-unleashed/reference/properties)
`;

/** Opens the file with properties for all decks, or offers to make one. */
export function openDefaultsFile(plugin: SlidesPlugin): void {
    const { app, settings } = plugin;
    const name = settings.defaultsFile;
    const file =
        app.vault.getFileByPath(name) ??
        (name && app.metadataCache.getFirstLinkpathDest(name, ""));
    if (file) show(plugin, file.path);
    else new DefaultsDialog(plugin, name || "Slide defaults.md").open();
}

function show(plugin: SlidesPlugin, path: string): void {
    fileOpener(plugin.app, () => plugin.host)(path, "tab");
}

class DefaultsDialog extends Modal {
    constructor(
        private readonly plugin: SlidesPlugin,
        private path: string,
    ) {
        super(plugin.app);
    }

    override onOpen(): void {
        this.setTitle("Create a defaults file?");
        this.contentEl.createEl("p", {
            text: "Its properties apply to all your presentations, for example the author or the theme. You can choose another file in the settings.",
        });
        new Setting(this.contentEl).setName("Name").addText((text) =>
            text.setValue(this.path).onChange((value) => {
                this.path = value;
            }),
        );
        new Setting(this.contentEl).addButton((button) =>
            button
                .setButtonText("Create")
                .setCta()
                .onClick(() => void this.create()),
        );
    }

    private async create(): Promise<void> {
        const { plugin } = this;
        const { vault } = this.app;
        const name = normalizePath(this.path.trim() || "Slide defaults");
        const path = /\.(md|ya?ml)$/.test(name) ? name : `${name}.md`;
        if (!(vault.getAbstractFileByPath(path) instanceof TFile)) {
            await makeFolder(vault, path.split("/").slice(0, -1).join("/"));
            await vault.create(path, path.endsWith(".md") ? TEXT : "");
        }
        this.close();
        await plugin.update({ ...plugin.settings, defaultsFile: path });
        show(plugin, path);
    }
}
