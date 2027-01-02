import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { editorInfoField } from "obsidian";

/** Tells where the cursor is, whenever the user moves it or types. */
export function followCursor(
    tell: (note: string, text: string, line: number) => void,
): Extension {
    return EditorView.updateListener.of((update) => {
        const { view } = update;
        const hasMoved = update.selectionSet || update.docChanged;
        if (!hasMoved || !view.hasFocus) return;
        const { state, line } = outermost(view);
        const file = state.field(editorInfoField, false)?.file;
        if (file) tell(file.path, state.doc.toString(), line);
    });
}

/** A cell of a table is an editor of its own, with its own lines. */
function outermost(view: EditorView): {
    state: EditorView["state"];
    line: number;
} {
    const element = view.dom.parentElement?.closest<HTMLElement>(".cm-editor");
    const note = element && EditorView.findFromDOM(element);
    const { state } = note || view;
    const at = note ? note.posAtDOM(view.dom) : state.selection.main.head;
    return { state, line: state.doc.lineAt(at).number - 1 };
}
