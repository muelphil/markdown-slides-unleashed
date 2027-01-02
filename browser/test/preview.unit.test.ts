import { withDefaults } from "../runtime/options.js";
import { connectPane } from "../runtime/preview.js";

type Listener = (event: unknown) => void;
const told: { type: string; h?: number }[] = [];
const pane = {
    postMessage: (message: { type: string }) => told.push(message),
};
let receive: Listener;

beforeEach(() => {
    told.length = 0;
    const context = {
        fillRect: () => {},
        getImageData: () => ({ data: [255, 255, 255, 255] }),
    };
    Object.assign(globalThis, {
        window: {
            parent: pane,
            addEventListener: (_: string, listener: Listener) => {
                receive = listener;
            },
        },
        document: {
            createElement: () => ({ getContext: () => context }),
            documentElement: {},
        },
        getComputedStyle: () => ({ getPropertyValue: () => "white" }),
    });
});

function startDeck() {
    const listeners: Record<string, Listener[]> = {};
    const fire = (name: string, event = {}) => {
        for (const listener of listeners[name] ?? []) listener(event);
    };
    const deck = {
        on: (name: string, listener: Listener) => {
            listeners[name] = [...(listeners[name] ?? []), listener];
        },
        slide: (h: number, v: number) =>
            fire("slidechanged", { indexh: h, indexv: v }),
    };
    connectPane(deck);
    return { deck, fire };
}

test("the cursor stays when a page loads again", () => {
    const { deck, fire } = startDeck();
    deck.slide(6, 0);
    fire("ready");
    expect(told).toEqual([{ type: "slides-unleashed-ready" }]);
});

test("the cursor follows the slides, but not when it leads them", () => {
    const { deck, fire } = startDeck();
    fire("ready");
    deck.slide(3, 1);
    const data = { type: "slides-unleashed-show", h: 9, v: 0 };
    receive({ source: pane, data });
    expect(told.slice(1)).toEqual([
        { type: "slides-unleashed-slide", h: 3, v: 1 },
    ]);
});

test("other windows cannot move the slides", () => {
    const { deck, fire } = startDeck();
    fire("ready");
    const slide = jest.spyOn(deck, "slide");
    receive({
        source: {},
        data: { type: "slides-unleashed-show", h: 9, v: 0 },
    });
    receive({ source: pane, data: { type: "slides-unleashed-toString" } });
    expect(slide).not.toHaveBeenCalled();
});

test("small frames show slides, and not one long page", () => {
    expect(withDefaults({}).scrollActivationWidth).toBe(5);
    Object.assign(window, { parent: window });
    expect(withDefaults({}).scrollActivationWidth).toBeUndefined();
});

test("a deck decides before the defaults", () => {
    expect(withDefaults({ controls: false })).toMatchObject({
        controls: false,
        history: true,
        mermaid: { theme: "default" },
    });
});
