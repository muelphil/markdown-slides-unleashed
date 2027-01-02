import { type App, normalizePath, type TFolder } from "obsidian";

const NAME = "New presentation";

/** Enough to see what a slide is. The rest is in the documentation. */
export function starter(theme: string): string {
    return `---
theme: ${JSON.stringify(theme)}
author:
---
# Title

The text below the title is the subtitle

---
<!--slide template=section-->

## First section

---

### First slide

- Three dashes on a line of their own start the next slide
- Type \`<\` for columns, templates and more

note:
Only the speaker view shows this.
`;
}

/** Makes a note with a few slides, and opens it with the title selected. */
export async function createPresentation(
    app: App,
    theme: string,
    folder?: TFolder,
): Promise<void> {
    const { vault, workspace, fileManager } = app;
    const source = workspace.getActiveFile()?.path ?? "";
    const parent = folder ?? fileManager.getNewFileParent(source);
    const pathOf = (number: number) =>
        normalizePath(
            `${parent.path}/${number === 1 ? NAME : `${NAME} ${number}`}.md`,
        );
    let number = 1;
    while (vault.getAbstractFileByPath(pathOf(number))) number++;
    const text = starter(theme);
    const file = await vault.create(pathOf(number), text);
    await workspace.getLeaf(false).openFile(file, { active: true });
    const editor = workspace.activeEditor?.editor;
    if (!editor) return;
    const start = text.indexOf("# Title") + 2;
    editor.setSelection(
        editor.offsetToPos(start),
        editor.offsetToPos(start + "Title".length),
    );
}
