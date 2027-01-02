import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { editorInfoField } from "obsidian";
import { noteOf } from "../editor/noteOf";

/** Tells where the cursor is, whenever the user moves it or types. */
export function followCursor(
    tell: (note: string, text: string, line: number) => void,
): Extension {
    return EditorView.updateListener.of(
        ({ view, state, selectionSet, docChanged }) => {
            if (!(selectionSet || docChanged) || !view.hasFocus) return;
            const file = state.field(editorInfoField, false)?.file;
            if (!file) return;
            const { doc, start } = noteOf(view);
            const { number } = state.doc.lineAt(state.selection.main.head);
            tell(file.path, doc.toString(), start + number - 1);
        },
    );
}
