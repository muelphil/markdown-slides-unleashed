/** Reveal and its plugins have no types. These are the parts that we use. */

export interface SlideIndex {
    h: number;
    v: number;
}

export interface DeckState {
    indexh: number;
    indexv: number;
    indexf?: number;
    overview?: boolean;
}

export interface KeyBinding {
    keyCode: number;
    key: string;
    description: string;
}

export interface SlideEvent {
    currentSlide: HTMLElement;
    indexh: number;
    indexv: number;
}

export interface AnimatedPair {
    from: HTMLElement;
    to: HTMLElement;
    options?: object;
}

export interface DeckConfig {
    width: number;
    height: number;
    margin: number;
    editMode?: boolean;
    autoAnimateStyles: string[];
    autoAnimateMatcher?: (from: HTMLElement, to: HTMLElement) => AnimatedPair[];
    mermaidPlugin?: object;
    slidesUnleashed?: PageConfig;
}

export interface Deck {
    addKeyBinding(binding: KeyBinding, callback: () => void): void;
    removeKeyBinding(keyCode: number): void;
    getConfig(): DeckConfig;
    getCurrentSlide(): HTMLElement | null;
    getHorizontalSlides(): HTMLElement[];
    getIndices(slide?: Element): SlideIndex;
    getRevealElement(): HTMLElement;
    getSlide(h: number, v?: number): HTMLElement | undefined;
    getSlideBackground(h: number, v: number): HTMLElement | undefined;
    getSlidePastCount(): number;
    getSlides(): HTMLElement[];
    getSlidesElement(): HTMLElement;
    getState(): DeckState;
    getTotalSlides(): number;
    isOverview(): boolean;
    isPrintView(): boolean;
    loadSlide(slide: HTMLElement): void;
    next(): void;
    prev(): void;
    on(name: string, listener: (event: SlideEvent) => void): void;
    off(name: string, listener: (event: SlideEvent) => void): void;
    setState(state: DeckState): void;
    slide(h: number, v?: number): void;
    syncFragments(slide: HTMLElement): void;
    toggleOverview(): void;
    triggerKey(keyCode: number): void;
}

/** What the compiler knows about a slide */
export interface SlideInfo extends SlideIndex {
    index: number;
    headings: string[];
    overlay?: string;
    theme?: string | null;
}

export interface Problem {
    severity: string;
    message: string;
    slide?: number;
    file?: string;
}

/** Our own options, which `src/presentation/render.ts` writes into the page */
export interface PageConfig {
    base?: string;
    math?: string;
    theme?: string | null;
    diagrams?: string;
    toolbar?: string | null;
    noteSteps?: boolean;
    transitions?: boolean;
    /** In seconds */
    duration?: number;
    slides?: SlideInfo[];
    /** Addresses at the server, and the path of the deck */
    live?: string;
    data?: string;
    path?: string;
    diagnostics?: Problem[];
}

export interface Button {
    /** Paths of a 24 px SVG */
    icon: string;
    label: string;
    key?: string;
    /** Makes it a large button in the speaker view. */
    description?: string;
    onClick: () => void;
}

/** The browser part of an extension */
export interface Behavior {
    id: string;
    options: unknown;
    styles?: string;
    /** Saves into a file next to the deck. */
    stores?: boolean;
    data?: unknown;
    /** Takes part in the speaker view: on the slide, or in the window. */
    speaker?: boolean | "window";
    setup(context: object): unknown;
}

/** What one window tells the other */
export interface WindowMessage {
    hello?: boolean;
    /** The speaker view is open. */
    speaker?: boolean;
    state?: DeckState;
    follow?: DeckState;
    /** For an extension */
    to?: string;
    data?: unknown;
}

/** What the slide tells the page around it */
export interface ShownSlide {
    state: DeckState;
    /** The page around it asked for this slide. */
    followed: boolean;
    number: number;
    total: number;
    notes: string;
    step: number;
    clicks: number;
}

interface Plugin {
    id: string;
    init?(deck: Deck): unknown;
}

interface ChartDefaults {
    animation: unknown;
    color: string;
    borderColor: string;
    font: { size: number; family: string };
    elements: { arc: { borderColor: string } };
    scales: {
        radialLinear: {
            pointLabels: { font: object };
            ticks: { showLabelBackdrop: boolean };
        };
    };
}

interface ChartColor {
    alpha(value: number): ChartColor;
    rgbString(): string;
}

interface ChartClass {
    new (
        context: CanvasRenderingContext2D | HTMLCanvasElement,
        config: object,
    ): {
        canvas: HTMLCanvasElement;
        update(mode?: string): void;
        draw(): void;
    };
    defaults: ChartDefaults;
    helpers: { color(value: string): ChartColor };
}

declare global {
    interface Window {
        SlidesUnleashed: Plugin & {
            use(behavior: Behavior): void;
            isPreview(): boolean;
            start(options: object): void;
            destroy(): void;
        };
        GridEditor?: Plugin;
        Reveal: { initialize(options: object): unknown };
        RevealHighlight?: Plugin;
        RevealZoom?: Plugin;
        RevealMath?: { MathJax3: Plugin; KaTeX: Plugin };
        RevealChart?: Plugin;
        RevealMermaid(): { init(deck: object): void };
        Chart?: ChartClass;
        MathJax?: { startup?: { promise?: Promise<unknown> } };
        pele?: { render(source: string, options: object): { svg: string } };
    }
}
