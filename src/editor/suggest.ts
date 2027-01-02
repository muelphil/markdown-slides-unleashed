import {
    type App,
    type Editor,
    type EditorPosition,
    EditorSuggest,
    type EditorSuggestContext,
    type EditorSuggestTriggerInfo,
    type TFile,
} from "obsidian";
import type { CompletionItem } from "../core/authoring/complete";
import type { SampleKind } from "../core/authoring/samples";
import type { Theme } from "../core/resources/theme";
import type { AuthoredNote } from "./authoring";
import { noteOf, viewOf } from "./noteOf";
import type { ThemePictures } from "./themePictures";

export interface SuggestOptions {
    open(path: string, text: string): AuthoredNote | null;
    enabled(): boolean;
    /** Pictures of templates and components, or null when they are off. */
    pictures(): Pick<ThemePictures, "get" | "peek"> | null;
}

/** Parts of Obsidian's list that it does not document. */
interface SuggestList {
    suggestEl?: HTMLElement;
    suggestions?: {
        selectedItem: number;
        values: unknown[] | null;
        setSelectedItem(index: number, event: KeyboardEvent): void;
        moveUp(event: KeyboardEvent): boolean;
        moveDown(event: KeyboardEvent): boolean;
    };
}

/** Opens the list. Obsidian does so itself only when somebody types. */
interface SuggestManager {
    trigger?(editor: Editor, file: TFile | null, opens: boolean): void;
}

const GALLERY = "slides-unleashed-gallery";

/** Completes commands, their arguments, values and citations. */
export class SlideSuggest extends EditorSuggest<CompletionItem> {
    private items: CompletionItem[] = [];
    private theme: Theme | null = null;
    private hasPictures = false;
    /** Shown before. They appear at once, and do not blink at each key. */
    private readonly images = new Map<string, HTMLImageElement>();

    constructor(
        app: App,
        private readonly options: SuggestOptions,
    ) {
        super(app);
        this.scope.register([], "ArrowLeft", (event) => this.move(event, -1));
        this.scope.register([], "ArrowRight", (event) => this.move(event, 1));
        this.moveByRows();
    }

    /** In a gallery, up and down go to the picture above or below. */
    private moveByRows(): void {
        const { suggestions } = this as SuggestList;
        if (!suggestions?.moveUp || !suggestions.moveDown) return;
        for (const [name, direction] of [
            ["moveUp", -1],
            ["moveDown", 1],
        ] as const) {
            const original = suggestions[name].bind(suggestions);
            suggestions[name] = (event) => {
                const next = this.neighbor(direction);
                if (next === null) return original(event);
                suggestions.setSelectedItem(next, event);
                return false;
            };
        }
    }

    /** Left and right only belong to the list when it is a gallery. */
    private move(event: KeyboardEvent, step: number): boolean | undefined {
        const { suggestions } = this as SuggestList;
        if (!this.hasPictures || !suggestions?.setSelectedItem) return;
        const next = suggestions.selectedItem + step;
        if (next >= 0 && next < this.items.length) {
            suggestions.setSelectedItem(next, event);
        }
        return false;
    }

    /** The nearest item in the next row, or null when this is no gallery. */
    private neighbor(direction: number): number | null {
        const { suggestEl, suggestions } = this as SuggestList;
        if (!this.hasPictures || !suggestEl || !suggestions) return null;
        const items = suggestEl.findAll(".suggestion-item");
        const current = items[suggestions.selectedItem];
        if (!current) return null;
        const column = ({ offsetLeft }: HTMLElement) => offsetLeft;
        const rows = [...new Set(items.map(({ offsetTop }) => offsetTop))];
        const row =
            rows[
                (rows.indexOf(current.offsetTop) + direction + rows.length) %
                    rows.length
            ];
        const inRow = items.filter(({ offsetTop }) => offsetTop === row);
        const nearest = inRow.findLast(
            (item) => column(item) <= column(current),
        );
        return items.indexOf(nearest ?? inRow[0]);
    }

    onTrigger(
        cursor: EditorPosition,
        editor: Editor,
        file: TFile | null,
    ): EditorSuggestTriggerInfo | null {
        const line = editor.getLine(cursor.line);
        const typed = line.slice(0, cursor.ch);
        // Most keys are ordinary text, so look before reading the note.
        if (!file || !this.options.enabled() || !/<|\{[{%]|@/.test(typed)) {
            return null;
        }
        const text = editor.getValue();
        const view = viewOf(editor);
        const whole = view && noteOf(view);
        const note = this.options.open(
            file.path,
            whole?.doc.toString() ?? text,
        );
        const offset = editor.posToOffset(cursor);
        const completion = note?.complete(
            text.slice(0, offset),
            line.slice(cursor.ch),
            (whole?.start ?? 0) + cursor.line,
        );
        if (!completion) return null;
        const query = text.slice(completion.from, offset);
        const [only] = completion.items;
        // Nothing left to complete.
        if (completion.items.length === 1 && only.insert === query) return null;
        this.items = completion.items;
        this.theme = completion.theme ?? null;
        this.showGallery();
        return {
            start: editor.offsetToPos(completion.from),
            end: cursor,
            query,
        };
    }

    /** Pictures need more space than a list of names. */
    private showGallery(): void {
        this.hasPictures =
            this.theme !== null &&
            this.options.pictures() !== null &&
            this.items.some(({ picture }) => picture);
        const { suggestEl } = this as SuggestList;
        suggestEl?.toggleClass(GALLERY, this.hasPictures);
    }

    getSuggestions(_context: EditorSuggestContext): CompletionItem[] {
        return this.items;
    }

    renderSuggestion(item: CompletionItem, el: HTMLElement): void {
        const { label, detail, picture } = item;
        this.addHeading(item, el);
        el.addClass("mod-complex", "se-suggestion");
        if (this.hasPictures && picture && this.theme) {
            const frame = el.createDiv("se-suggestion-picture");
            this.fill(frame, this.theme, picture, label);
        }
        const content = el.createDiv({ cls: "suggestion-content" });
        content.createDiv({ cls: "suggestion-title", text: label });
        if (detail) content.createDiv({ cls: "suggestion-note", text: detail });
    }

    /** Above the first item of each group, when there are several. */
    private addHeading(item: CompletionItem, el: HTMLElement): void {
        const before = this.items[this.items.indexOf(item) - 1];
        const isOnly = this.items.every(({ group }) => group === item.group);
        if (!item.group || isOnly || before?.group === item.group) return;
        const heading = createDiv({
            cls: "se-suggestion-group",
            text: item.group,
        });
        el.parentElement?.insertBefore(heading, el);
    }

    private fill(
        frame: HTMLElement,
        theme: Theme,
        kind: SampleKind,
        name: string,
    ): void {
        const pictures = this.options.pictures();
        const known = pictures?.peek(theme, kind, name);
        if (known) frame.append(this.image(known));
        else {
            void pictures?.get(theme, kind, name).then((src) => {
                if (src) frame.append(this.image(src));
            });
        }
    }

    private image(src: string): HTMLImageElement {
        const image =
            this.images.get(src) ?? createEl("img", { attr: { src, alt: "" } });
        this.images.set(src, image);
        return image;
    }

    selectSuggestion({
        insert,
        caret = insert.length,
        selected = 0,
        isUnfinished,
    }: CompletionItem): void {
        if (!this.context) return;
        const { editor, file, start, end } = this.context;
        const from = editor.posToOffset(start);
        editor.replaceRange(insert, start, end, "slides-unleashed");
        editor.setSelection(
            editor.offsetToPos(from + caret),
            editor.offsetToPos(from + caret + selected),
        );
        this.close();
        if (!isUnfinished) return;
        const { workspace } = this.app as App & {
            workspace: { editorSuggest?: SuggestManager };
        };
        workspace.editorSuggest?.trigger?.(editor, file, true);
    }
}
