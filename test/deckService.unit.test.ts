import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NodeHost } from "../src/cli/nodeHost";
import { DEFAULT_SETTINGS } from "../src/settings";

const DECK = "Deck.md";

let root: string;
let host: NodeHost;
const write = (file: string, text: string) => {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
};
beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "slides-decks-"));
    write("Data.md", "---\nvalue: 1\n---\n");
    write("Other.md", "Other");
    host = new NodeHost({ ...DEFAULT_SETTINGS, theme: "" }, root, ".", "");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const compile = (text: string, base?: string) =>
    host.decks.compile(DECK, text, base);

test("the same text is compiled once, also with other line ends", () => {
    const deck = compile("A\n---\nB\n");
    expect(compile("A\n---\nB")).toBe(deck);
    expect(host.decks.find(DECK, "A\n---\nB\n\n")).toBe(deck);
    expect(compile("A\n---\nC")).not.toBe(deck);
    expect(compile("A\n---\nB", "")).not.toBe(deck);
});

test("the editor and the file do not push each other out", () => {
    const [saved, typed] = [compile("A"), compile("A and more")];
    expect(compile("A")).toBe(saved);
    expect(compile("A and more")).toBe(typed);
});

test("saving a deck keeps what was compiled from the same text", () => {
    const deck = compile("A");
    host.changed(DECK);
    expect(compile("A")).toBe(deck);
    host.changed("Other.md");
    expect(compile("A")).not.toBe(deck);
});

test("a deck changes with the notes that it uses", () => {
    const included = "![[Data]]\n";
    write("Data.md", "first");
    expect(compile(included).markdown).toContain("first");
    write("Data.md", "second");
    expect(host.decks.dependsOn(DECK, "Data.md")).toBe(true);
    // Also when another note was saved in between
    host.changed("Other.md");
    expect(host.decks.dependsOn(DECK, "Data.md")).toBe(true);
    host.changed("Data.md");
    expect(compile(included).markdown).toContain("second");
});

test("a deck that includes itself is compiled again", () => {
    write("Other.md", "![[Deck#Part]]");
    write(DECK, "![[Other]]\n---\n# Part\none");
    const text = () => host.readFile(DECK) ?? "";
    const deck = compile(text());
    expect(deck.dependencies.has(DECK)).toBe(true);
    host.changed(DECK);
    expect(compile(text())).not.toBe(deck);
});

test("new files are found after the vault has reported them", () => {
    expect(host.findFile("New.md")).toBeNull();
    write("Folder/New.md", "New");
    host.changed();
    expect(host.findFile("New.md")).toBe("Folder/New.md");
    expect(host.readFile("Folder/New.md")).toBe("New");
});

test("an editor that is empty for a moment does not hide what a note includes", () => {
    const note = "A\n---\n![[Other]]";
    compile(note);
    compile("");
    expect(host.decks.dependsOn(DECK, "Other.md")).toBe(true);
    compile(note);
    expect(host.decks.dependsOn(DECK, "Other.md")).toBe(true);
    expect(host.decks.dependsOn(DECK, "Data.md")).toBe(false);
});
