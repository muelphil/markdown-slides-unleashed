import {
    debounce,
    type Editor,
    ItemView,
    MarkdownView,
    type Menu,
    type TFile,
    type WorkspaceLeaf,
} from "obsidian";
import { type GridBox, insertGrid } from "../editor/gridInsertion";
import { lineOfSlide, slideAtLine, slideInNote } from "../platform/deckService";
import { DOCUMENTATION } from "../settings";
import type { SlidesPlugin } from "./plugin";

export const PREVIEW = "slides-unleashed-preview";

/** Longer than the editor waits, which then has read the same text. */
const TYPING_PAUSE = 500;

/** Reveal's position of a slide. */
interface Position {
    h: number;
    v: number;
}

/** What pages of decks tell, and what they listen to. */
type FromPage =
    | { type: "slides-unleashed-ready" }
    | ({ type: "slides-unleashed-slide" } & Position)
    | { type: "slides-unleashed-speaker" }
    | { type: "slides-unleashed-focus-frame" }
    | ({ type: "slides-unleashed-grid-draw"; slide?: string } & GridBox);
type ToPage =
    | ({ type: "slides-unleashed-show" } & Position)
    | { type: "slides-unleashed-reload" }
    | { type: "slides-unleashed-covered"; height: number };

/** Shows a deck next to its note. Each follows the other. */
export class SlidePreview extends ItemView {
    private frame: HTMLIFrameElement | null = null;
    /** False while the frame shows an error, which cannot reload itself. */
    private isReady = false;
    private position: Position = { h: 0, v: 0 };
    private gridButton: HTMLElement;
    private editButton: HTMLElement;

    constructor(
        leaf: WorkspaceLeaf,
        private readonly plugin: SlidesPlugin,
    ) {
        super(leaf);
        this.addButtons();
        this.registerDomEvent(window, "message", (event) => {
            if (event.source && event.source === this.frame?.contentWindow) {
                this.onMessage(event.data as FromPage);
            }
        });
    }

    getViewType(): string {
        return PREVIEW;
    }

    getDisplayText(): string {
        const name = this.plugin.deck?.name;
        return name ? `Preview: ${name}` : "Slide preview";
    }

    getIcon(): string {
        return "presentation";
    }

    async onClose(): Promise<void> {
        this.followLater.cancel();
    }

    /** Shows another deck from its first slide. */
    show(address: URL): void {
        this.isReady = false;
        this.position = { h: 0, v: 0 };
        this.contentEl.empty();
        this.contentEl.addClass("slides-unleashed-preview");
        this.frame = createSlideFrame(this.contentEl, address);
        this.frame.addEventListener("load", () => this.reportStatusBar());
    }

    get isEmpty(): boolean {
        return this.frame === null;
    }

    reload(): void {
        this.updateButtons();
        if (this.isReady) this.send({ type: "slides-unleashed-reload" });
        // The server was not there before.
        else if (this.frame) this.frame.src = String(this.frame.src);
    }

    private send(message: ToPage): void {
        this.frame?.contentWindow?.postMessage(
            message,
            new URL(this.frame.src).origin,
        );
    }

    private addButtons(): void {
        const { plugin } = this;
        const { paneMode } = plugin.settings;
        // The last one is the first from the left.
        if (paneMode !== "tab") {
            this.addAction("link", "Show slides of the open note", () => {
                void plugin.showPreview();
            });
        }
        if (paneMode === "sidebar") {
            this.addAction("monitor-x", "Close preview", () => {
                this.leaf.detach();
            });
        }
        this.addAction("globe", "Present in browser", () =>
            this.openInBrowser(),
        );
        this.addAction("speech", "Open speaker view", () =>
            this.openSpeakerView(),
        );
        this.addAction("palette", "Choose theme", () => plugin.chooseTheme());
        this.gridButton = this.addAction("grid", "Show grid", () => {
            void plugin.change({ showGrid: !plugin.settings.showGrid });
        });
        this.editButton = this.addAction(
            "square-dashed-mouse-pointer",
            "Draw a box on the slide",
            () => void plugin.change({ editMode: !plugin.settings.editMode }),
        );
        this.addAction("refresh-cw", "Reload slides", () => this.reload());
        this.updateButtons();
    }

    private updateButtons(): void {
        const { showGrid, editMode } = this.plugin.settings;
        for (const [button, isOn] of [
            [this.gridButton, showGrid],
            [this.editButton, editMode],
        ] as const) {
            button?.toggleClass("is-active", isOn);
            button?.setAttribute("aria-pressed", String(isOn));
        }
    }

    onPaneMenu(menu: Menu, source: string): void {
        super.onPaneMenu(menu, source);
        const { plugin } = this;
        const { deck } = plugin;
        if (source !== "more-options" || !deck) return;
        menu.addSeparator();
        if (plugin.hasPhoneRemote) {
            menu.addItem((item) =>
                item
                    .setIcon("smartphone")
                    .setTitle("Connect phone as remote")
                    .onClick(() => void plugin.connectPhone()),
            );
        }
        menu.addItem((item) =>
            item
                .setIcon("printer")
                .setTitle("Print or save as PDF")
                .onClick(() => void plugin.printDeck(deck)),
        );
        menu.addItem((item) =>
            item
                .setIcon("folder-down")
                .setTitle("Export as HTML")
                .onClick(() => void plugin.exportDeck(deck)),
        );
        menu.addItem((item) =>
            item
                .setIcon("circle-help")
                .setTitle("Open documentation")
                .onClick(() => window.open(DOCUMENTATION)),
        );
    }

    openInBrowser(): void {
        window.open(this.addressOfSlide());
    }

    /**
     * Opens the slides and the speaker view as two windows, which follow each
     * other. A page that opens the second one itself would be a blocked popup.
     */
    openSpeakerView(): void {
        window.open(this.addressOfSlide());
        window.open(this.addressOfSlide("speaker"));
    }

    private addressOfSlide(parameter = ""): URL | string {
        const { deck } = this.plugin;
        if (!deck) return "";
        const address = this.plugin.server.addressOf(deck.path);
        address.search = parameter;
        address.hash = `/${this.position.h}/${this.position.v}`;
        return address;
    }

    private onMessage(message: FromPage): void {
        switch (message?.type) {
            case "slides-unleashed-ready":
                this.isReady = true;
                break;
            case "slides-unleashed-slide":
                this.position = { h: message.h, v: message.v };
                this.moveCursor(this.position);
                break;
            case "slides-unleashed-speaker":
                this.openSpeakerView();
                break;
            case "slides-unleashed-focus-frame":
                if (this.plugin.settings.editMode) this.frame?.focus();
                break;
            case "slides-unleashed-grid-draw":
                this.addGrid(message, readPosition(message.slide));
                break;
        }
    }

    private get decks() {
        return this.plugin.host.decks;
    }

    private moveCursor({ h, v }: Position): void {
        const note = this.noteOfDeck();
        if (!note) return;
        const { file, editor } = note;
        const deck = this.decks.compile(file.path, editor.getValue());
        const line = lineOfSlide(deck, h, v);
        if (line === null) return;
        const place = { line, ch: 0 };
        editor.setCursor(place);
        editor.scrollIntoView({ from: place, to: place }, true);
    }

    /** Adds a drawn area to the slide it was drawn on. */
    private addGrid(
        { left, top, width, height }: GridBox,
        slide: Position | null,
    ): void {
        const box = { left, top, width, height };
        const isArea =
            Object.values(box).every(Number.isFinite) &&
            width > 0 &&
            height > 0;
        if (!this.plugin.settings.editMode || !isArea) return;
        // Later, because the click that ends the drawing takes the focus.
        window.setTimeout(() => {
            const note = this.noteOfDeck();
            if (!note) return;
            const { file, editor } = note;
            const text = editor.getValue();
            const insertion = insertGrid(
                this.decks.compile(file.path, text),
                text,
                editor.getCursor().line,
                box,
                slide,
            );
            editor.focus();
            insertLines(editor, insertion.line, insertion.text);
            editor.setCursor({ line: insertion.cursor, ch: 0 });
        }, 0);
    }

    /** The open note that the preview shows. */
    private noteOfDeck(): { file: TFile; editor: Editor } | null {
        const { deck } = this.plugin;
        for (const { view } of this.app.workspace.getLeavesOfType("markdown")) {
            if (view instanceof MarkdownView && view.file && view.file === deck)
                return { file: view.file, editor: view.editor };
        }
        return null;
    }

    /** Show the slide with the cursor, after a pause when the text is new. */
    onCursor(note: string, text: string, line: number): void {
        const deck = this.plugin.deck?.path;
        // The preview stays on its deck while other notes are open.
        if (!deck || !this.decks.dependsOn(deck, note)) return;
        this.followLater.cancel();
        if (note !== deck || this.decks.find(note, text)) {
            this.follow(note, text, line);
        } else this.followLater(note, text, line);
    }

    private readonly followLater = debounce(
        (note: string, text: string, line: number) =>
            this.follow(note, text, line),
        TYPING_PAUSE,
        true,
    );

    /** The note with the cursor is the deck, or one that it includes. */
    private follow(note: string, text: string, line: number): void {
        const deck = this.plugin.deck?.path;
        if (!deck) return;
        const slide =
            note === deck
                ? slideAtLine(this.decks.compile(note, text), line)
                : slideInNote(this.decks.open(deck), note, line);
        if (!slide) return;
        const { h, v } = slide;
        if (h === this.position.h && v === this.position.v) return;
        this.position = { h, v };
        this.send({ type: "slides-unleashed-show", h, v });
    }

    onResize(): void {
        super.onResize();
        this.reportStatusBar();
    }

    /** The status bar lies on top of panes, so buttons there move up. */
    private reportStatusBar(): void {
        if (!this.frame) return;
        const bar = this.containerEl.doc.querySelector(".status-bar");
        const height = bar
            ? coveredHeight(
                  this.frame.getBoundingClientRect(),
                  bar.getBoundingClientRect(),
              )
            : 0;
        this.send({ type: "slides-unleashed-covered", height });
    }
}

/** A page with slides, which may run scripts and open windows. */
export function createSlideFrame(
    parent: HTMLElement,
    address: URL,
): HTMLIFrameElement {
    return parent.createEl("iframe", {
        attr: {
            src: String(address),
            sandbox: "allow-scripts allow-same-origin allow-popups",
        },
    });
}

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

/** How much of the lower end of a frame is behind a bar. */
export function coveredHeight(frame: Box, bar: Box): number {
    const isBeside = bar.right <= frame.left || bar.left >= frame.right;
    const isHidden = bar.bottom <= bar.top || bar.top <= frame.top;
    return isBeside || isHidden ? 0 : Math.max(0, frame.bottom - bar.top);
}

function insertLines(editor: Editor, line: number, text: string): void {
    const last = editor.lastLine();
    if (line <= last) editor.replaceRange(text, { line, ch: 0 });
    else {
        const end = { line: last, ch: editor.getLine(last).length };
        editor.replaceRange(`\n${text}`, end);
    }
}

/** `"1,2"` or `"1/2"`. */
function readPosition(value: string | undefined): Position | null {
    const [, h, v] = /^(\d+)(?:[,/](\d+))?$/.exec(String(value ?? "")) ?? [];
    return h === undefined ? null : { h: Number(h), v: Number(v ?? 0) };
}
