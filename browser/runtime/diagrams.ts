import { DRAWN } from "./fit";
import { toElements } from "./html";
import {
    type DiagramConfig,
    FRONT_MATTER,
    isPie,
    mermaidPie,
    pelePie,
    type ThemeVariables,
} from "./pie";
import type { DeckConfig } from "./types";

/** Mermaid's theme variables and the Pele variables that match them. */
const VARIABLES: Record<string, string[]> = {
    background: ["bg"],
    textColor: ["fg"],
    primaryTextColor: ["fg", "node-text"],
    nodeTextColor: ["fg", "node-text"],
    lineColor: ["line"],
    primaryColor: ["surface"],
    mainBkg: ["surface"],
    secondaryColor: ["surface-alt"],
    clusterBkg: ["surface-alt"],
    primaryBorderColor: ["border"],
    nodeBorder: ["border"],
    clusterBorder: ["border"],
    titleColor: ["muted"],
};
const CONFIG = /^\s*---\r?\n[\s\S]*?^config: (\{.*\})$[\s\S]*?\r?\n---/m;

/** What Mermaid draws well with `look: handDrawn`. It ignores that for others. */
const DRAWN_BY_HAND = /^(?:\s|%%.*\r?\n)*(?:flowchart|graph|stateDiagram)\b/;

const CONFIG_LINE = /^config: \{.*\}$/m;

let count = 0;

/** Mermaid has not drawn this one yet. */
export const WAITING = "se-waiting";

/**
 * Draw all diagrams with Pele. Mermaid is loaded only when it was chosen, or
 * when Pele does not support a diagram.
 */
export async function renderDiagrams(
    root: HTMLElement,
    preferred: string,
    revealConfig: DeckConfig,
): Promise<void> {
    const fallback: HTMLElement[] = [];
    for (const element of root.querySelectorAll<HTMLElement>(".mermaid")) {
        const source = element.textContent.trim();
        const config = readConfig(source);
        const renderer =
            config.renderer ??
            (isDrawnByHand(source, config) ? "mermaid" : preferred);
        if (renderer === "mermaid" || !window.pele) {
            fallback.push(element);
            continue;
        }
        try {
            drawWithPele(element, source, config);
        } catch (error) {
            const { message } = error as Error;
            console.warn("Pele cannot draw this diagram", message);
            element.dataset.reason = message;
            fallback.push(element);
        }
    }
    for (const element of fallback) element.classList.add(WAITING);
    if (fallback.length > 0) await drawWithMermaid(fallback, revealConfig);
}

export function isDrawnByHand(
    source: string,
    { look }: DiagramConfig,
): boolean {
    const body = source.replace(FRONT_MATTER, "");
    return look === "handDrawn" && DRAWN_BY_HAND.test(body);
}

/** The compiler writes the merged configuration as one line of JSON. */
function readConfig(source: string): DiagramConfig {
    try {
        return JSON.parse(CONFIG.exec(source)?.[1] ?? "{}") as DiagramConfig;
    } catch {
        return {};
    }
}

function drawWithPele(
    element: HTMLElement,
    source: string,
    config: DiagramConfig,
): void {
    const variables = config.themeVariables ?? {};
    const style = getComputedStyle(element);
    const fontSize = Number.parseFloat(variables.fontSize) || undefined;
    const pie = fontSize && isPie(source);
    const { svg } = window.pele.render(source, {
        idPrefix: `se-diagram-${++count}-`,
        fontSize: pie ? pelePie.fontSize(fontSize) : fontSize,
        fontFamily:
            variables.fontFamily ?? config.fontFamily ?? style.fontFamily,
        links: true,
    });
    element.replaceChildren(toElements(svg));
    element.classList.add("se-pele");
    if (pie) pelePie.finish(element.querySelector("svg"), fontSize, config);
    applyVariables(element, variables);
}

function applyVariables(element: HTMLElement, variables: ThemeVariables): void {
    const ignored: string[] = [];
    for (const [name, value] of Object.entries(variables)) {
        const targets = VARIABLES[name] ?? seriesOf(name);
        if (targets) {
            for (const target of targets) {
                element.style.setProperty(`--pele-${target}`, value);
            }
        } else if (name.startsWith("pele-")) {
            element.style.setProperty(`--${name}`, value);
        } else if (!["fontSize", "fontFamily"].includes(name)) {
            ignored.push(name);
        }
    }
    if (ignored.length > 0) {
        console.warn(`Pele ignores these settings: ${ignored.join(", ")}`);
    }
}

/** Mermaid counts pie slices from 1, and branches and scales from 0. */
function seriesOf(name: string): string[] | null {
    const [, kind, number] = /^(pie|cScale|git)(\d+)$/.exec(name) ?? [];
    if (!kind) return null;
    const index = Number(number) - (kind === "pie" ? 1 : 0);
    return [`series-${(index % 8) + 1}`];
}

async function drawWithMermaid(
    elements: HTMLElement[],
    revealConfig: DeckConfig,
): Promise<void> {
    await loadScript("plugin/mermaid/mermaid.js", "RevealMermaid");
    const pies = new Map<Element, DiagramConfig>();
    for (const element of elements) {
        const source = element.textContent;
        if (!isPie(source)) continue;
        const config = readConfig(source);
        pies.set(element, config);
        config.themeVariables = mermaidPie.variables(
            config.themeVariables ?? {},
        );
        element.textContent = source.replace(
            CONFIG_LINE,
            () => `config: ${JSON.stringify(config)}`,
        );
    }
    const mermaidPlugin = {
        ...revealConfig.mermaidPlugin,
        afterRender(element: HTMLElement) {
            const svg = element.querySelector("svg");
            if (svg && pies.has(element)) {
                mermaidPie.finish(svg, pies.get(element));
            }
            element.dispatchEvent(new Event(DRAWN, { bubbles: true }));
        },
    };
    // Mermaid replaces the text once, with the diagram or with a message.
    const observer = new MutationObserver((changes) => {
        for (const { target } of changes)
            (target as Element).classList?.remove(WAITING);
    });
    for (const element of elements) {
        observer.observe(element, { childList: true });
    }
    // The plugin draws whatever `.mermaid` elements it finds.
    window.RevealMermaid().init({
        getConfig: () => ({ ...revealConfig, mermaidPlugin }),
        getRevealElement: () => ({ querySelectorAll: () => elements }),
    });
}

/** Load a script next to this one, unless it is already there. */
async function loadScript(path: string, global: keyof Window): Promise<void> {
    if (window[global]) return;
    const base = document
        .querySelector<HTMLScriptElement>('script[src$="plugin/runtime.js"]')
        .src.replace(/plugin\/runtime\.js$/, "");
    await new Promise<unknown>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = base + path;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Cannot load ${path}`));
        document.head.append(script);
    });
}
