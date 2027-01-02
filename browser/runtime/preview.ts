import type { Deck, Problem, SlideIndex } from "./types";

const MESSAGE = "slides-unleashed-";

interface PaneMessage extends SlideIndex {
    type: string;
    height: number;
}

/**
 * The pane in Obsidian follows the slides, and moves them to the cursor. It
 * also tells how much of the page the status bar covers.
 */
export function connectPane(deck: Deck): void {
    const tell = (type: string, data?: SlideIndex) =>
        window.parent.postMessage({ type: MESSAGE + type, ...data }, "*");
    let isLed = false;
    const actions: Record<string, (data: PaneMessage) => void> = {
        show({ h, v }) {
            isLed = true;
            deck.slide(h, v);
            isLed = false;
        },
        reload: () => window.location.reload(),
        covered({ height }) {
            document.documentElement.style.setProperty(
                "--se-covered",
                `${Math.max(0, Number(height) || 0)}px`,
            );
        },
    };
    window.addEventListener(
        "message",
        ({ data, source }: MessageEvent<PaneMessage>) => {
            const type = data?.type;
            if (source !== window.parent || typeof type !== "string") return;
            if (!type.startsWith(MESSAGE)) return;
            const name = type.slice(MESSAGE.length);
            if (Object.hasOwn(actions, name)) actions[name](data);
        },
    );
    // Not before, because a page that loads again returns to its slide, and
    // the cursor would jump there while somebody types.
    deck.on("ready", () => {
        tell("ready");
        deck.on("slidechanged", ({ indexh: h, indexv: v }) => {
            if (!isLed) tell("slide", { h, v });
        });
    });
}

/** List problems in the preview pane, never in front of an audience. */
export function showProblems(deck: Deck, diagnostics?: Problem[]): void {
    if (!diagnostics?.length || window.parent === window) return;
    const list = document.createElement("details");
    list.className = "se-problems";
    const summary = document.createElement("summary");
    summary.textContent =
        diagnostics.length === 1
            ? "1 problem"
            : `${diagnostics.length} problems`;
    list.append(summary);
    for (const { slide, severity, message, file } of diagnostics) {
        const item = document.createElement("button");
        item.type = "button";
        item.className = `se-problem-${severity}`;
        item.textContent = [slide && `Slide ${slide}`, file, message]
            .filter(Boolean)
            .join(" · ");
        if (slide) {
            item.addEventListener("click", () => {
                const target = document.querySelector(
                    `section[data-se-index="${slide}"]`,
                );
                const { h, v } = deck.getIndices(target);
                deck.slide(h, v);
            });
        }
        list.append(item);
    }
    document.body.append(list);
}
