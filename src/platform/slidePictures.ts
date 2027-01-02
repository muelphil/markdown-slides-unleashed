import { setTimeout as sleep } from "node:timers/promises";

/** A page in a browser without a window: Chrome, or one that Obsidian has. */
export interface HiddenPage {
    send(
        method: string,
        params?: Record<string, unknown>,
    ): Promise<Record<string, unknown>>;
    evaluate<T>(expression: string): Promise<T>;
    picture(format?: "png" | "webp"): Promise<Buffer>;
}

export interface Picture {
    number: number;
    data: Buffer;
}

export async function ready(browser: HiddenPage): Promise<void> {
    for (let attempt = 0; attempt < 150; attempt++) {
        if (await browser.evaluate("!!window.Reveal?.isReady?.()")) {
            await sleep(700);
            return;
        }
        await sleep(100);
    }
    throw new Error("The deck did not load");
}

export function view(
    browser: HiddenPage,
    width: number,
    height: number,
    /** Pixels of the picture for each of the page. */
    scale = 1,
) {
    return browser.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: scale,
        mobile: false,
    });
}

/** Slides change at once. Boxes with an animation still run it. */
export const NO_TRANSITIONS = `(() => {
    const style = document.createElement("style");
    style.textContent = ".reveal .slides section, .reveal .slide-background, .reveal .fragment { transition: none !important }";
    document.head.append(style);
})()`;

/**
 * Go to a slide with all its steps shown, and wait until it is still.
 * @param rest Milliseconds to wait for what has no animation.
 */
export function show(number: number, rest = 250): string {
    return `(async () => {
        const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const { h, v } = Reveal.getIndices(Reveal.getSlides()[${number - 1}]);
        Reveal.slide(h, v, 99);
        await pause(${rest});
        const slide = Reveal.getCurrentSlide();
        const charts = [...slide.querySelectorAll("canvas[data-chart]")];
        // The plugin adds the data half a second after a slide appears.
        if (charts.length > 0) await pause(500);
        for (const { chart } of charts) {
            chart?.stop();
            chart?.update("none");
        }
        const running = document.getAnimations().filter((animation) =>
            slide.contains(animation.effect.target) && animation.effect.getComputedTiming().endTime < 5000);
        await Promise.race([Promise.allSettled(running.map((animation) => animation.finished)), pause(3000)]);
    })()`;
}

/** Shows pictures in a grid, with their numbers if there is space for them. */
export async function arrange(
    browser: HiddenPage,
    pictures: Picture[],
    { columns, width, label = 0 }: Record<string, number>,
): Promise<void> {
    const gap = 8;
    const item = (width - (columns + 1) * gap) / columns;
    const row = Math.round((item * 9) / 16) + label + gap;
    const rows = Math.ceil(pictures.length / columns);
    await view(browser, width, rows * row + gap);
    const items = pictures.map(
        ({ number, data }) =>
            `<figure><figcaption>${number}</figcaption><img src="data:image/png;base64,${data.toString("base64")}"></figure>`,
    );
    const html = `<style>
        body { display: grid; grid-template-columns: repeat(${columns}, 1fr); gap: ${gap}px; margin: ${gap}px; background: #777; font: 14px/${label}px sans-serif; color: #fff }
        figure { margin: 0 } img { display: block; width: 100% }
        figcaption { height: ${label}px; overflow: hidden }
    </style>${items.join("")}`;
    await browser.evaluate(
        `document.open(); document.write(${JSON.stringify(html)}); document.close();
        Promise.all([...document.images].map((image) => image.decode())).then(() => {})`,
    );
}
