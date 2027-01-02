import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { readCollection } from "../src/cli/collection";
import { readOptions, UsageError } from "../src/cli/options";
import { selected } from "../src/cli/pictures";
import { assertDifferentNames, writeStartPage } from "../src/cli/site";

describe("command line", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "slides-cli-"));
    mkdirSync(path.join(root, "plugin"));
    writeFileSync(path.join(root, "plugin/runtime.js"), "");
    writeFileSync(path.join(root, "Talk.md"), "# A");
    const read = (...args: string[]) =>
        readOptions([...args, "--root", root], root);

    it("finds decks inside the root", () => {
        expect(read("check", "Talk.md").decks).toEqual(["Talk.md"]);
        expect(() => read("check", "Missing.md")).toThrow(UsageError);
        expect(() => read("check")).toThrow("needs at least one deck");
    });

    it("finds the vault, whatever its settings folder is called", () => {
        const vault = mkdtempSync(path.join(os.tmpdir(), "slides-vault-"));
        const plugin = path.join(vault, ".config/plugins/slides-unleashed");
        const talks = path.join(vault, "Talks");
        for (const folder of [plugin, talks, path.join(vault, ".git")]) {
            mkdirSync(folder, { recursive: true });
        }
        writeFileSync(path.join(vault, ".config/app.json"), "{}");
        writeFileSync(
            path.join(plugin, "data.json"),
            JSON.stringify({ themesDirectory: "Looks" }),
        );
        const deck = path.join(talks, "Talk.md");
        writeFileSync(deck, "# A");
        const { decks, settings } = readOptions(["check", deck], root);
        expect(decks).toEqual(["Talks/Talk.md"]);
        expect(settings.themesDirectory).toBe("Looks");
    });

    it("writes exports and pictures to different folders", () => {
        expect(path.basename(read("build", "Talk.md").out)).toBe("export");
        expect(path.basename(read("pictures", "Talk.md").out)).toBe("pictures");
    });

    it("puts themes of a site next to the decks", () => {
        const { site, shared, settings } = read("build", "Talk.md", "--site");
        expect([site, shared]).toEqual([true, true]);
        expect(settings.themesDirectory).toBe("Themes");
    });

    it("starts a site with the only deck, or with a list", async () => {
        const out = mkdtempSync(path.join(os.tmpdir(), "slides-site-"));
        const start = () => readFileSync(path.join(out, "index.html"), "utf-8");
        writeFileSync(path.join(out, "Talk.html"), "deck");
        const page = {
            title: "My <talks>",
            showDate: (date: string) => `on ${date}`,
        };
        const talk = { file: "Talk.html", title: "Q & <A>", listed: true };
        const old = {
            file: "b/index.html",
            title: "$&",
            subtitle: "More",
            date: "2025-01-31",
            listed: true,
        };
        const recent = { ...old, file: "d/index.html", date: "2026-01-01" };
        const hidden = { file: "c/index.html", title: "Draft", listed: false };
        await writeStartPage(out, [talk], page);
        expect(start()).toBe("deck");
        await writeStartPage(out, [talk, old, hidden, recent], page);
        expect(start().match(/href="[^"]+"/g)).toEqual([
            'href="d/"',
            'href="b/"',
            'href="Talk.html"',
        ]);
        expect(start()).toContain("<b>Q &amp; &lt;A></b></a>");
        expect(start()).toContain(
            '<b>$&amp;</b><time datetime="2025-01-31">on 2025-01-31</time><small>More</small>',
        );
        expect(start()).toContain("<h1>My &lt;talks></h1>");
        expect(start()).not.toContain("Draft");
        expect(() => assertDifferentNames(["a/Talk.md", "b/talk.md"])).toThrow(
            "Two decks are called talk.md",
        );
    });

    describe("a folder with many presentations", () => {
        const folder = (files: string[], config = "") => {
            const folder = mkdtempSync(path.join(os.tmpdir(), "slides-many-"));
            for (const file of files) {
                const target = path.join(folder, file);
                mkdirSync(path.dirname(target), { recursive: true });
                writeFileSync(target, "# A");
            }
            if (config) {
                writeFileSync(path.join(folder, "presentations.yml"), config);
            }
            return folder;
        };
        const addresses = (files: string[], config?: string) =>
            Object.fromEntries(
                readCollection(folder(files, config), [
                    "Themes",
                ]).presentations.map(({ address, deck }) => [address, deck]),
            );

        it("has one in each folder with notes", () => {
            expect(
                addresses([
                    "README.md",
                    "Lightning.md",
                    "decision_models/Slides.md",
                    "decision_models/Appendix.md",
                    "My talk/My talk.md",
                    "My talk/A.md",
                    "2025/workshop/Part 2.md",
                    "2025/workshop/Part 10.md",
                    "Themes/ink/overlay.md",
                    "_drafts/Slides.md",
                    "images/plot.png",
                ]),
            ).toEqual({
                Lightning: "Lightning.md",
                decision_models: "decision_models/Slides.md",
                "My-talk": "My talk/My talk.md",
                "2025/workshop": "2025/workshop/Part 2.md",
            });
        });

        it("follows its configuration", () => {
            const files = ["a/Slides.md", "b/Slides.md", "c/Slides.md"];
            const config =
                "title: Talks\npresentations:\n  c: { listed: false }\n  new: b\n  a: false";
            expect(addresses(files, config)).toEqual({
                c: "c/Slides.md",
                new: "b/Slides.md",
            });
            expect(
                addresses(files, "auto: false\npresentations: { b: true }"),
            ).toEqual({ b: "b/Slides.md" });
        });

        it("leaves out folders for other things, wherever it is run", () => {
            const talks = folder([
                "a/Slides.md",
                "Themes/ink/templates/title.md",
                "Papers/Doe.md",
            ]);
            const config = path.join(talks, "settings.json");
            writeFileSync(config, '{ "citationsDirectory": "Papers" }');
            const above = path.dirname(talks);
            for (const start of [talks, above]) {
                const args = ["--root", start, "--config", config];
                expect(
                    readOptions(
                        ["build", talks, ...args, "--assets", root],
                        root,
                    ).collection?.presentations,
                ).toHaveLength(1);
            }
        });

        it("says what is wrong", () => {
            const files = ["a/Slides.md"];
            const wrong = (config: string) => () => addresses(files, config);
            expect(wrong("presentation: {}")).toThrow("unknown word");
            expect(wrong("presentations: { a: { date: May } }")).toThrow(
                "2026-03-01",
            );
            expect(wrong("presentations: { b: no.md }")).toThrow("cannot find");
            expect(wrong("presentations: { dist: a }")).toThrow("an address");
            expect(wrong("presentations: { ../x: a }")).toThrow("an address");
            expect(wrong("presentations: { a: false }")).toThrow(
                "There are no",
            );
            expect(() => addresses(["a b/Slides.md", "a-b/Slides.md"])).toThrow(
                "same address",
            );
        });
    });

    it("selects slides", () => {
        expect(selected(undefined, 3)).toEqual([1, 2, 3]);
        expect(selected("2", 9)).toEqual([2]);
        expect(selected("1,4-6", 5)).toEqual([1, 4, 5]);
    });
});
