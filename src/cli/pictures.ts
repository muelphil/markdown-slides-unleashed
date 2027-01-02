import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
    arrange,
    NO_TRANSITIONS,
    type Picture,
    ready,
    show,
    view,
} from "../platform/slidePictures";
import { Browser } from "./browser";
import { print } from "./print";

const PER_SHEET = 12;

interface PictureOptions {
    slides?: string;
    /** File for one image of all pictures. */
    sheet?: string;
    program?: string;
}

/** Takes a picture of every slide, and overviews of twelve slides each. */
export async function takePictures(
    url: string,
    out: string,
    { slides, sheet, program }: PictureOptions,
): Promise<void> {
    await mkdir(out, { recursive: true });
    const browser = await Browser.open(program);
    try {
        await view(browser, 1600, 900);
        await browser.send("Page.navigate", { url });
        await ready(browser);
        await browser.evaluate(NO_TRANSITIONS);
        const total = await browser.evaluate<number>(
            "Reveal.getSlides().length",
        );
        const pictures: Picture[] = [];
        for (const number of selected(slides, total)) {
            await browser.evaluate(show(number));
            const data = await browser.picture();
            const name = `${String(number).padStart(2, "0")}.png`;
            await writeFile(path.join(out, name), data);
            pictures.push({ number, data });
            for (const problem of await browser.evaluate<string[]>(PROBLEMS)) {
                print(`  slide ${number}: ${problem}`);
            }
        }
        for (let first = 0; first < pictures.length; first += PER_SHEET) {
            const part = pictures.slice(first, first + PER_SHEET);
            const name = `overview-${first / PER_SHEET + 1}.png`;
            await writeFile(
                path.join(out, name),
                await overview(browser, part),
            );
        }
        if (sheet) {
            await arrange(browser, pictures, { columns: 2, width: 1280 });
            const isWebp = sheet.toLowerCase().endsWith(".webp");
            await writeFile(
                sheet,
                await browser.picture(isWebp ? "webp" : "png"),
            );
        }
        print(`${pictures.length} of ${total} slides in ${out}`);
    } finally {
        await browser.close();
    }
}

/** `3`, `3-8` or `1,4-6`, or all slides. */
export function selected(slides: string | undefined, total: number): number[] {
    const numbers = Array.from({ length: total }, (_, index) => index + 1);
    if (!slides) return numbers;
    const ranges = slides.split(",").map((range) => {
        const [first, last = first] = range.split("-").map(Number);
        return [first, last];
    });
    return numbers.filter((number) =>
        ranges.some(([first, last]) => number >= first && number <= last),
    );
}

async function overview(
    browser: Browser,
    pictures: Picture[],
): Promise<Buffer> {
    await arrange(browser, pictures, { columns: 3, width: 1600, label: 17 });
    return browser.picture();
}

/** Runs in the presentation: what does not fit, is missing or too small. */
const PROBLEMS = `(() => {
    const slide = Reveal.getCurrentSlide();
    const scale = Reveal.getScale();
    const { width, height } = Reveal.getComputedSlideSize();
    const frame = document.querySelector(".reveal .slides").getBoundingClientRect();
    const found = new Set();
    const name = (element) => element.tagName.toLowerCase() + [...element.classList].slice(0, 2).map((c) => "." + c).join("");
    for (const element of slide.querySelectorAll("*")) {
        const box = element.getBoundingClientRect();
        if (!box.width || element.closest("svg, .katex, .MathJax, [aria-hidden]")) continue;
        if (element.tagName === "IMG" && !element.naturalWidth) found.add("image is missing: " + element.getAttribute("src"));
        const { overflowY, fontSize } = getComputedStyle(element);
        const more = element.scrollHeight - element.clientHeight;
        if (overflowY !== "visible" && more > 4) found.add(Math.round(more) + "px do not fit in " + name(element));
        if (element.matches("[data-se-grid]")) {
            const inner = [...element.children].map((child) => child.getBoundingClientRect()).filter((child) => child.width);
            const out = Math.max(0, ...inner.map((child) => Math.max(box.top - child.top, child.bottom - box.bottom))) / scale;
            if (out > 4) found.add("the content is " + Math.round(out) + "px higher than its grid: “" + element.textContent.trim().slice(0, 40) + "”");
        }
        const text = [...element.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
        if (!text) continue;
        const beyond = Math.max(box.bottom - frame.top - height * scale, box.right - frame.left - width * scale) / scale;
        if (beyond > 4) found.add(Math.round(beyond) + "px outside of the slide: " + name(element) + " “" + element.textContent.trim().slice(0, 40) + "”");
        if (parseFloat(fontSize) < 18 && !element.closest("sup, sub")) found.add("small text, " + Math.round(parseFloat(fontSize)) + "px: " + name(element));
    }
    return [...found].slice(0, 6);
})()`;
