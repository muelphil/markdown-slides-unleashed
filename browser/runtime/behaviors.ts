import { notify } from "./notice";
import type { Store } from "./store";
import type {
    Behavior,
    Button,
    Deck,
    SlideEvent,
    SlideIndex,
    SlideInfo,
} from "./types";

/** What works in the window around the slides, too */
export type SmallDeck = Pick<
    Deck,
    | "addKeyBinding"
    | "removeKeyBinding"
    | "getCurrentSlide"
    | "getRevealElement"
    | "isPrintView"
    | "on"
    | "off"
> & { getState(): object };

export interface Tools {
    store: Store;
    slides: (SlideInfo | SlideIndex)[];
    live?: string;
    speaker?: boolean | "window";
    addButton: (id: string, button: Button) => HTMLElement | null;
    send: (id: string, data: unknown) => void;
    fill?: (isOn: boolean) => void;
}

export type Behaviors = ReturnType<typeof createBehaviors>;

/** Runs the browser parts of extensions and cleans up after them. */
export function createBehaviors() {
    const registered: Behavior[] = [];
    const disposers: (() => void)[] = [];
    /** What gets messages from the other window, by extension. */
    const receivers = new Map<string, (data: unknown) => void>();

    return {
        add: (behavior: Behavior): void => void registered.push(behavior),

        /** Pass on what the same extension sent in another window. */
        deliver: (id: string, data: unknown): void => receivers.get(id)?.(data),

        has: (id: string) => registered.some((behavior) => behavior.id === id),

        /**
         * `tools` has the store of the page, and how to add buttons and send
         * messages. An extension says where it takes part in the speaker view:
         * on the current slide (`true`) or in the window around it.
         */
        start(deck: SmallDeck, tools: Tools): void {
            for (const behavior of registered) {
                if (tools.speaker && behavior.speaker !== tools.speaker)
                    continue;
                try {
                    addStyles(behavior);
                    const context = createContext(deck, behavior, tools);
                    const dispose = behavior.setup(context);
                    if (typeof dispose === "function") {
                        disposers.push(dispose as () => void);
                    }
                } catch (error) {
                    // One broken extension must not stop the presentation.
                    console.error(`Extension "${behavior.id}" failed`, error);
                }
            }
        },

        stop(): void {
            for (const dispose of disposers.splice(0)) dispose();
            receivers.clear();
        },
    };

    function addStyles({ styles }: Behavior): void {
        if (!styles) return;
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(styles);
        document.adoptedStyleSheets.push(sheet);
        disposers.push(() => {
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
                (other) => other !== sheet,
            );
        });
    }

    function createContext(deck: SmallDeck, behavior: Behavior, tools: Tools) {
        const { store, slides, live, speaker, addButton, send, fill } = tools;
        const printing = deck.isPrintView();
        return {
            deck,
            options: behavior.options,
            slides,
            printing,
            speaker: Boolean(speaker),
            live: live ?? null,
            notify,
            /** In the speaker view, the slide takes the whole window. */
            fill: (isOn: boolean) => fill?.(isOn),
            send: (data: unknown) => send(behavior.id, data),
            onMessage: (callback: (data: unknown) => void) =>
                receivers.set(behavior.id, callback),
            data: store.load(behavior),
            save: (data: unknown) => {
                if (!printing) store.save(behavior, data);
            },
            addButton: (button: Button) => addButton(behavior.id, button),
            onSlide(callback: (slide: HTMLElement) => void) {
                const current = deck.getCurrentSlide();
                if (current) callback(current);
                const listener = (event: SlideEvent) =>
                    callback(event.currentSlide);
                deck.on("slidechanged", listener);
                disposers.push(() => deck.off("slidechanged", listener));
            },
            onKey(key: string, description: string, callback: () => void) {
                const label = String(key).toUpperCase();
                const keyCode = label.charCodeAt(0);
                deck.addKeyBinding(
                    { keyCode, key: label, description },
                    callback,
                );
                disposers.push(() => deck.removeKeyBinding(keyCode));
            },
        };
    }
}
