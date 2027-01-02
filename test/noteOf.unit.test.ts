import { Text } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { noteOf } from "../src/editor/noteOf";

/** As much of an editor as is asked for, with the editor of its note. */
const editor = (text: string, note?: EditorView, isShown = true) => {
    const view = {
        dom: {},
        state: {
            doc: Text.of(text.split("\n")),
            field: () => ({ editor: { cm: note ?? view } }),
        },
    } as unknown as EditorView;
    if (note) {
        Object.assign(note, { posAtDOM: () => note.state.doc.line(3).from });
        Object.assign(note.dom, { contains: () => isShown });
    }
    return view;
};
const read = (view: EditorView) => {
    const { doc, start } = noteOf(view);
    return { text: doc.toString(), start };
};
const NOTE = "# Title\n\n| a | b |\n| - | - |";

test("the editor of a note is the note", () => {
    expect(read(editor(NOTE))).toEqual({ text: NOTE, start: 0 });
});

test("the cell of a table is in its note", () => {
    expect(read(editor("a", editor(NOTE)))).toEqual({ text: NOTE, start: 2 });
    // Before it is in the page, nobody knows the line.
    const hidden = editor("a", editor(NOTE), false);
    expect(read(hidden)).toEqual({ text: NOTE, start: 0 });
});

test("an editor without a note has only its own text", () => {
    const view = editor("text");
    Object.assign(view.state, { field: (): undefined => undefined });
    expect(read(view)).toEqual({ text: "text", start: 0 });
});
