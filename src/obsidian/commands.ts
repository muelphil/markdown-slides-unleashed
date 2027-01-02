import type { Command, TFile } from "obsidian";
import { readThemeSource } from "../core/resources/themeSource";
import { openDefaultsFile } from "../editor/defaultsFile";
import { ThemeInstaller } from "../editor/installTheme";
import { DOCUMENTATION } from "../settings";
import type { SlidesPlugin } from "./plugin";

/** Hotkeys of users refer to the ids, so these stay. */
export function addCommands(plugin: SlidesPlugin): void {
    const show = (): void => void plugin.showOrReload();
    plugin.addRibbonIcon("presentation", "Show or reload slides", show);

    /** Only offered while a note is open. */
    const forNote = (
        run: (note: TFile) => unknown,
    ): Pick<Command, "checkCallback"> => ({
        checkCallback: (checking) => {
            const note = plugin.chosenDeck;
            if (note && !checking) void run(note);
            return note !== null;
        },
    });

    const commands: Command[] = [
        {
            id: "open-preview",
            // Among names that match as well, Obsidian lists the shortest
            // first. So this one has to stay the shortest. Since Obsidian 1.16
            // aliases are searched without the name of the plugin in front,
            // which puts the command first for "show", "reload" and "slides".
            name: "Show slides",
            ...{
                aliases: [
                    "Slides",
                    "Show slides",
                    "Reload slides",
                    `${plugin.manifest.name}: Show or reload slide preview`,
                ],
            },
            callback: show,
        },
        {
            id: "new-presentation",
            name: "New presentation",
            callback: () => plugin.newPresentation(),
        },
        {
            id: "present",
            name: "Present in browser",
            ...forNote((note) =>
                plugin.withPreview(note, (view) => view.openInBrowser()),
            ),
        },
        {
            id: "open-speaker-view",
            name: "Open speaker view",
            ...forNote((note) =>
                plugin.withPreview(note, (view) => view.openSpeakerView()),
            ),
        },
        {
            id: "print-active-presentation",
            name: "Print or save as PDF",
            ...forNote((note) => plugin.printDeck(note)),
        },
        {
            id: "export-active-presentation-html",
            name: "Export as HTML",
            ...forNote((note) => plugin.exportDeck(note)),
        },
        {
            id: "open-documentation",
            name: "Open documentation",
            callback: () => {
                window.open(DOCUMENTATION);
            },
        },
        {
            id: "start-server-preview",
            name: "Start slide preview server",
            callback: () => void plugin.server.start(),
        },
        {
            id: "stop-server-preview",
            name: "Stop slide preview server",
            callback: () => void plugin.server.stop(),
        },
        {
            id: "choose-theme",
            name: "Choose theme",
            ...forNote((note) => plugin.chooseTheme(note)),
        },
        {
            id: "install-theme",
            name: "Install theme from GitHub",
            callback: () => installTheme(plugin),
        },
        {
            id: "open-defaults-file",
            name: "Open defaults file",
            callback: () => openDefaultsFile(plugin),
        },
        {
            id: "connect-phone",
            name: "Connect phone as remote",
            checkCallback: (checking) => {
                if (!plugin.hasPhoneRemote) return false;
                if (!checking) void plugin.connectPhone();
                return true;
            },
        },
    ];
    for (const command of commands) plugin.addCommand(command);
}

/** A note can name a theme that is not there yet. */
function installTheme(plugin: SlidesPlugin): void {
    const note = plugin.activeNote;
    const theme: unknown =
        note && plugin.app.metadataCache.getFileCache(note)?.frontmatter?.theme;
    const isLink = typeof theme === "string" && readThemeSource(theme);
    new ThemeInstaller(plugin, isLink ? String(theme) : "").open();
}
