import {
    ButtonComponent,
    Modal,
    Notice,
    normalizePath,
    parseYaml,
    requestUrl,
    type Vault,
} from "obsidian";
import { readThemeLink, type ThemeSource } from "../core/resources/themeSource";
import type { SlidesPlugin } from "../obsidian/plugin";
import {
    archiveOf,
    findThemes,
    type PackedTheme,
    readArchive,
} from "../platform/themeArchive";

const EXAMPLE = "https://github.com/someone/slide-themes/tree/main/ink";

/** Asks for an address on GitHub and puts the theme into the themes folder. */
export class ThemeInstaller extends Modal {
    private readonly root: string;
    private button: ButtonComponent;
    private message: HTMLElement;

    constructor(
        private readonly plugin: SlidesPlugin,
        private readonly address = "",
    ) {
        super(plugin.app);
        this.root = normalizePath(plugin.settings.themesDirectory || "Themes");
    }

    override onOpen(): void {
        const { contentEl } = this;
        this.setTitle("Install theme from GitHub");
        contentEl.addClass("slides-unleashed-install");
        contentEl.createEl("p", {
            text: "Address of the theme’s folder, as your browser shows it. The address of a repository installs all themes in it.",
        });
        const input = contentEl.createEl("input", {
            type: "text",
            value: this.address,
            placeholder: EXAMPLE,
            attr: { "aria-label": "Address", spellcheck: "false" },
        });
        this.message = contentEl.createEl("p", { attr: { role: "status" } });
        contentEl.createEl("p", {
            cls: "setting-item-description",
            text: `It goes into the folder “${this.root}”. A theme can run scripts in your presentation, so only install those from people you trust.`,
        });
        const start = (): void => {
            void this.install(input.value);
        };
        this.button = new ButtonComponent(
            contentEl.createDiv("modal-button-container"),
        ).onClick(start);
        this.reset();
        input.addEventListener("input", () => this.reset());
        input.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" || event.isComposing) return;
            event.preventDefault();
            if (!this.button.disabled) start();
        });
        input.focus();
    }

    /** What the button does next, when it is not about the address. */
    private next: (() => Promise<void>) | null = null;

    private reset(): void {
        this.next = null;
        this.message.setText("");
        this.button.setButtonText("Install").setCta().setDisabled(false);
    }

    private async install(address: string): Promise<void> {
        const label = this.button.buttonEl.getText();
        this.button.setButtonText("Installing…").setDisabled(true);
        try {
            await (this.next ?? (() => this.download(address)))();
        } catch (error) {
            this.next = null;
            this.message.setText(
                error instanceof Error ? error.message : String(error),
            );
            this.button.setButtonText(label);
        }
        this.button.setDisabled(false);
    }

    private async download(address: string): Promise<void> {
        const source = readThemeLink(address);
        if (!source)
            throw new Error(
                `This is not the address of a theme on GitHub, such as ${EXAMPLE}`,
            );
        const themes = findThemes(await load(source), source, parseYaml);
        if (themes.length === 0) {
            throw new Error("There is no theme.yaml at this address");
        }
        const { vault } = this.app;
        const places = themes.map((theme) => ({
            theme,
            folder: placeOf(vault, this.root, theme.id),
        }));
        for (const { folder } of places) {
            await refuseClone(vault, this.root, folder);
        }
        const old = places.filter(({ folder }) =>
            vault.getFolderByPath(folder),
        );
        const write = () => this.write(places);
        if (old.length === 0) return write();
        const names = old.map(({ folder }) => `“${folder}”`).join(", ");
        this.message.setText(
            `Already there: ${names}. Replace? The old folder goes to the trash.`,
        );
        this.button.setButtonText("Replace");
        this.next = write;
    }

    private async write(
        places: { theme: PackedTheme; folder: string }[],
    ): Promise<void> {
        const { vault, fileManager } = this.app;
        for (const { theme, folder } of places) {
            const old = vault.getFolderByPath(folder);
            if (old) await fileManager.trashFile(old);
            for (const [name, content] of theme.files) {
                const path = `${folder}/${name}`;
                await makeFolder(vault, path.slice(0, path.lastIndexOf("/")));
                await vault.createBinary(path, content.buffer);
            }
        }
        this.close();
        await this.plugin.onThemesInstalled(this.root);
        this.plugin.pictures.prepare(places.map(({ theme }) => theme.id));
        const names = places.map(({ theme }) => `“${theme.id}”`).join(", ");
        new Notice(
            `Installed ${names}. Use it with the command “Choose theme”.`,
        );
    }
}

async function load(source: ThemeSource): Promise<Map<string, Uint8Array>> {
    const { status, arrayBuffer } = await requestUrl({
        url: archiveOf(source),
        throw: false,
    }).catch(() => {
        throw new Error("GitHub cannot be reached");
    });
    if (status === 404) {
        throw new Error(
            `GitHub cannot find this. Check the address. If the repository is private, clone it into your themes folder: git clone ${source.repository}`,
        );
    }
    if (status !== 200) throw new Error(`GitHub answered with ${status}`);
    return readArchive(arrayBuffer);
}

/** Where the theme is now, which can be deeper, or where it goes. */
function placeOf(vault: Vault, root: string, id: string): string {
    const isManifest = /^theme\.(ya?ml|md)$/;
    const found = vault
        .getFiles()
        .find(
            ({ name, parent, path }) =>
                isManifest.test(name) &&
                path.startsWith(`${root}/`) &&
                parent?.name.toLowerCase() === id.toLowerCase(),
        );
    return found?.parent?.path ?? `${root}/${id}`;
}

/** Git updates its own folders, and may have changes to keep. */
async function refuseClone(
    vault: Vault,
    root: string,
    folder: string,
): Promise<void> {
    for (let path = folder; path.startsWith(`${root}/`); ) {
        if (await vault.adapter.exists(`${path}/.git`)) {
            throw new Error(`“${path}” was cloned. Update it with: git pull`);
        }
        path = path.slice(0, path.lastIndexOf("/"));
    }
}

export async function makeFolder(vault: Vault, path: string): Promise<void> {
    if (path && !vault.getFolderByPath(path)) await vault.createFolder(path);
}
