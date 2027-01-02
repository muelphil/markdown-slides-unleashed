import { parseYaml } from "obsidian";
import { isDict, toText } from "../core/types";
import type { SlidesPlugin } from "./plugin";
import { createSlideFrame } from "./preview";

/**
 * A code block `slide` in a note shows a slide of a deck:
 * `slide: "[[My talk]]"` and `page: 3`, which is 0 for the first slide.
 */
export function renderSlideBlock(
    { host, server }: SlidesPlugin,
    source: string,
    element: HTMLElement,
): void {
    const parameters = read(source);
    // Without quotes, `[[Talk]]` is a list in a list.
    const link = toText(parameters?.slide);
    const deck = link && host.findFile(link);
    if (!deck) {
        element.createEl("p", {
            text: link
                ? `Cannot find “${link}”`
                : 'A slide needs a note, such as slide: "[[Talk]]"',
        });
        return;
    }
    const address = server.addressOf(`embed/${deck}`);
    address.hash = `/${toText(parameters.page) || "0"}`;
    createSlideFrame(
        element.createDiv({ cls: "slides-unleashed-preview" }),
        address,
    );
}

function read(source: string) {
    try {
        const parameters: unknown = parseYaml(source);
        return isDict(parameters) ? parameters : null;
    } catch {
        return null;
    }
}
