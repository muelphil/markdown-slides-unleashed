import { printWhenReady } from "../runtime/print";

describe("printing", () => {
    it("waits for pictures and diagrams, but not forever", async () => {
        jest.useFakeTimers();
        const print = jest.fn();
        const image: { finish?: () => void } = {};
        const picture = {
            decode: () =>
                new Promise<void>((resolve) => {
                    image.finish = resolve;
                }),
        };
        let unfinished: object | null = {};
        const root = {
            querySelectorAll: (selector: string) =>
                selector === "img" ? [picture] : [],
            querySelector: () => unfinished,
        };
        const deck = { on: (_: string, run: () => void) => run() };
        const defaults = { animation: {} };
        Object.assign(globalThis, {
            window: {
                print,
                Chart: { defaults },
                setTimeout: (run: () => void, time: number) =>
                    setTimeout(run, time),
                requestAnimationFrame: (run: () => void) => setTimeout(run, 16),
            },
            document: { fonts: { ready: Promise.resolve() } },
        });
        printWhenReady(deck, root);
        expect(defaults.animation).toBe(false);
        await jest.advanceTimersByTimeAsync(1000);
        expect(print).not.toHaveBeenCalled();
        image.finish?.();
        await jest.advanceTimersByTimeAsync(1000);
        expect(print).not.toHaveBeenCalled();
        unfinished = null;
        await jest.advanceTimersByTimeAsync(200);
        expect(print).toHaveBeenCalledTimes(1);

        printWhenReady(deck, root);
        await jest.advanceTimersByTimeAsync(21_000);
        expect(print).toHaveBeenCalledTimes(2);
        jest.useRealTimers();
    });
});
