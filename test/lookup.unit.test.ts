import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NodeHost } from "../src/cli/nodeHost";
import { readOptions } from "../src/cli/options";

test("links find the very file, and the one next to the deck first", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "slides-lookup-"));
    for (const file of [
        "plugin/runtime.js",
        "one/Slides.md",
        "one/my-plot.png",
        "shared/plot.png",
        "two/Slides.md",
        "two/plot.png",
    ]) {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), "");
    }
    const args = ["check", "one/Slides.md", "--root", root, "--assets", root];
    const { settings } = readOptions(args, root);
    const host = new NodeHost(settings, root, root, path.join(root, "out"));
    host.openDeck("two/Slides.md");
    expect(host.findFile("plot.png")).toBe("two/plot.png");
    host.openDeck("one/Slides.md");
    expect(host.findFile("my-plot.png")).toBe("one/my-plot.png");
    expect(host.findFile("shared/plot.png")).toBe("shared/plot.png");
    expect(host.findFile("plot.png")).not.toBe("one/my-plot.png");
});
