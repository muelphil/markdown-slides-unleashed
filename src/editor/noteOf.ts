import type { Text } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { type Editor, editorInfoField } from "obsidian";

/** The editor of Obsidian that belongs to an editor of CodeMirror. */
export const viewOf = (editor: Editor | undefined): EditorView | undefined =>
    (editor as { cm?: EditorView } | undefined)?.cm;

/**
 * The note that an editor is in. A cell of a table is an editor of its own,
 * with only its text, and would be taken for the whole note.
 */
export function noteOf(view: EditorView): {
    doc: Text;
    /** 0-based line in the note where this editor starts. */
    start: number;
} {
    const info = view.state.field(editorInfoField, false);
    const note = viewOf(info?.editor) ?? view;
    const { doc } = note.state;
    // A new cell is not in the page yet.
    const isInside = note !== view && note.dom.contains(view.dom);
    if (!isInside) return { doc, start: 0 };
    // While the note changes, its page can still be longer than its text.
    const place = Math.min(note.posAtDOM(view.dom), doc.length);
    return { doc, start: doc.lineAt(place).number - 1 };
}
