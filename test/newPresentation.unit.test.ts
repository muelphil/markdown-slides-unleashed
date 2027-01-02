import type { App, TFolder } from "obsidian";
import { openNote } from "../src/editor/authoring";
import { createPresentation, starter } from "../src/editor/newPresentation";
import type { SlidesHost } from "../src/platform/host";
import { compile } from "./core/memoryHost";

jest.mock(
    "obsidian",
    () => ({ normalizePath: (path: string) => path.replace(/^\/+/, "") }),
    { virtual: true },
);

describe("a new presentation", () => {
    it("has slides without problems", () => {
        const body = starter("plain").replace(/^---\n[\s\S]*?\n---\n/, "");
        const deck = compile(body, { properties: { theme: "plain" } });
        expect(deck.diagnostics).toEqual([]);
        expect(deck.slides).toHaveLength(3);
    });

    it("gets a name that is free", async () => {
        const files = new Set(["Talks/New presentation.md"]);
        const openFile = jest.fn();
        const app = {
            vault: {
                getAbstractFileByPath: (path: string) =>
                    files.has(path) || null,
                create: async (path: string) => {
                    files.add(path);
                    return path;
                },
            },
            workspace: {
                getActiveFile: (): null => null,
                getLeaf: () => ({ openFile }),
                activeEditor: null as null,
            },
            fileManager: { getNewFileParent: () => ({ path: "/" }) },
        } as unknown as App;
        await createPresentation(app, "plain", { path: "Talks" } as TFolder);
        await createPresentation(app, "plain");
        expect(openFile.mock.calls.map(([file]) => file)).toEqual([
            "Talks/New presentation 2.md",
            "New presentation.md",
        ]);
    });
});

describe("a note without anything of a deck", () => {
    const host = {
        settings: { themesDirectory: "", componentsDirectory: "" },
        decks: { compile: (_path: string, text: string) => compile(text) },
    } as unknown as SlidesHost;

    it("gets suggestions while its slides are shown", () => {
        expect(openNote(host, "A.md", "# Hi")).toBeNull();
        const note = openNote(host, "A.md", "# Hi", true);
        expect(note?.complete("<!--colu", "", 0)?.items[0].label).toBe(
            "columns",
        );
    });
});
