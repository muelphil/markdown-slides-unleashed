import { Notice, type Setting } from "obsidian";
import {
    readSettings,
    type SavedSettings,
    type Settings,
} from "../../settings";

export function exportSettings(settings: Settings): void {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
        type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    createEl("a", {
        href: url,
        attr: { download: "slides-unleashed-settings.json" },
    }).click();
    URL.revokeObjectURL(url);
}

/** Adds a button that reads a file made by `exportSettings`. */
export function addImport(
    setting: Setting,
    apply: (settings: Settings) => Promise<void>,
): void {
    const input = setting.controlEl.createEl("input", {
        type: "file",
        cls: "slides-unleashed-hidden-file-input",
        attr: { accept: "application/json,.json" },
    });
    const load = async () => {
        const file = input.files?.item(0);
        input.value = "";
        if (!file) return;
        try {
            const saved = JSON.parse(await file.text()) as SavedSettings;
            await apply(readSettings(saved));
            new Notice("Slides Unleashed: settings imported.");
        } catch (error) {
            console.error("Slides Unleashed: cannot import settings", error);
            new Notice(
                "Slides Unleashed: that file contains no valid settings.",
            );
        }
    };
    input.addEventListener("change", () => void load());
    setting.addButton((button) =>
        button.setButtonText("Import").onClick(() => input.click()),
    );
}
