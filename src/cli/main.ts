import { spawn } from "node:child_process";
import { statSync, watch } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { clearTimeout, setTimeout } from "node:timers";
import { type Diagnostic, toText } from "../core/types";
import { isDataFile } from "../platform/deckData";
import { DeckExporter } from "../presentation/export";
import { SlidesServer } from "../presentation/server";
import { addedOn } from "./history";
import { install } from "./install";
import { NodeHost } from "./nodeHost";
import { type CliOptions, HELP, readOptions, UsageError } from "./options";
import { takePictures } from "./pictures";
import { print } from "./print";
import {
    assertDifferentNames,
    type Page,
    pageAt,
    pageOf,
    writeStartPage,
} from "./site";

async function main(argv: string[]): Promise<number> {
    if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
        print(HELP);
        return 0;
    }
    // Processing steps log for the developer console.
    console.debug = () => {};
    const options = readOptions(argv, __dirname);
    const host = new NodeHost(
        options.settings,
        options.root,
        options.assets,
        options.out,
        options.shared,
    );
    switch (options.command) {
        case "check":
            return check(options, host);
        case "build":
            return build(options, host);
        case "install":
            return install(options, host);
        case "serve":
            await serve(options, host);
            return 0;
        case "pictures":
            return pictures(options, host);
    }
}

function check({ decks, json }: CliOptions, host: NodeHost): number {
    const results = decks.map((deck) => {
        const { slides, firstLine, diagnostics } = host.compile(deck);
        const outline = slides.map(({ h, v, line }) => ({
            h,
            v,
            // Counted from 1, as in editors.
            line: firstLine + line + 1,
        }));
        return { deck, slides: slides.length, diagnostics, outline };
    });
    if (json) print(JSON.stringify(results, null, 2));
    else {
        for (const { deck, slides, diagnostics } of results) {
            print(`${deck}: ${slides} slides`);
            report(diagnostics);
        }
    }
    return results.some(({ diagnostics }) => hasErrors(diagnostics)) ? 1 : 0;
}

const ISO = "YYYY-MM-DD";

async function build(
    { decks, collection, root, out, site, shared, settings }: CliOptions,
    host: NodeHost,
): Promise<number> {
    if (site && !collection) assertDifferentNames(decks);
    const pages: Page[] = [];
    const exporter = new DeckExporter(host);
    let failed = false;
    for (const [index, deck] of decks.entries()) {
        const { diagnostics, properties, slides } = host.compile(deck);
        const presentation = collection?.presentations[index];
        const file = presentation ? pageAt(presentation.address) : pageOf(deck);
        const listed = presentation?.listed ?? true;
        pages.push({
            file,
            title:
                presentation?.title ||
                toText(properties.title) ||
                slides.find(({ title }) => title)?.title ||
                presentation?.address ||
                path.basename(deck, ".md"),
            subtitle: toText(properties.subtitle),
            date:
                presentation?.date ??
                // Text, because a year alone is a number and not a day.
                host.formatDate(toText(properties.date), ISO) ??
                // Only the start page shows it.
                (listed && site ? addedOn(path.join(root, deck)) : undefined),
            listed,
        });
        if (presentation) print(`${deck} → /${presentation.address}`);
        report(diagnostics);
        failed ||= hasErrors(diagnostics);
        await exporter.export(deck, shared ? file : undefined);
    }
    if (site) {
        await writeStartPage(out, pages, {
            title: collection?.title ?? "Slides",
            showDate: (date) =>
                host.formatDate(date, settings.dateFormat) ?? date,
        });
    }
    return failed ? 1 : 0;
}

async function serve(
    { decks, root, open, settings }: CliOptions,
    host: NodeHost,
): Promise<void> {
    const port = Number(settings.port) || 3000;
    const url = new URL(`http://localhost:${port}`);
    const server = new SlidesServer(host, url);
    await server.start();
    if (!server.running) {
        process.exitCode = 1;
        return;
    }
    const [deck] = decks;
    const address = deck ? server.addressOf(deck) : url;
    print(`Serving ${address}\nPress Ctrl+C to stop.`);
    const show = () => deck && report(host.compile(deck).diagnostics);
    show();
    if (open) openBrowser(String(address));

    // Editors write a file in several steps, so wait until they are done.
    let timer: NodeJS.Timeout | undefined;
    const files = new Set<string>();
    let isSameSet = true;
    watch(root, { recursive: true }, (event, file) => {
        if (!file || /(^|[\\/])\.|node_modules/.test(file)) return;
        // The page itself has saved these. Windows also reports their folder.
        if (isDataFile(file) || isFolder(path.join(root, file))) return;
        files.add(file.replaceAll("\\", "/"));
        // Links can lead elsewhere when there are other files than before.
        if (event === "rename") isSameSet = false;
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (isSameSet) for (const name of files) host.changed(name);
            else host.changed();
            files.clear();
            isSameSet = true;
            show();
            server.reloadBrowsers();
        }, 80);
    });
}

function isFolder(file: string): boolean {
    return statSync(file, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

async function pictures(
    { decks: [deck], out, slides, sheet, browser }: CliOptions,
    host: NodeHost,
): Promise<number> {
    const { diagnostics } = host.compile(deck);
    report(diagnostics);
    const port = await freePort();
    const url = new URL(`http://localhost:${port}`);
    const server = new SlidesServer(host, url);
    await server.start();
    try {
        const address = String(server.addressOf(deck));
        await takePictures(address, out, {
            slides,
            sheet,
            program: browser,
        });
    } finally {
        await server.stop();
    }
    return hasErrors(diagnostics) ? 1 : 0;
}

/** Obsidian may be using the port from the settings. */
function freePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const probe = createServer().once("error", reject);
        probe.listen(0, "localhost", () => {
            const address = probe.address();
            const port = typeof address === "object" ? address?.port : 0;
            probe.close(() => resolve(port ?? 0));
        });
    });
}

function hasErrors(diagnostics: Diagnostic[]): boolean {
    return diagnostics.some(({ severity }) => severity === "error");
}

function report(diagnostics: Diagnostic[]): void {
    for (const { severity, slide, file, message } of diagnostics) {
        const place = [slide && `slide ${slide}`, file].filter(Boolean);
        console.error(
            `  ${severity}${place.length ? ` (${place.join(", ")})` : ""}: ${message}`,
        );
    }
}

function openBrowser(url: string): void {
    const [command, args]: [string, string[]] =
        process.platform === "win32"
            ? ["cmd", ["/c", "start", "", url]]
            : [process.platform === "darwin" ? "open" : "xdg-open", [url]];
    spawn(command, args, {
        detached: true,
        stdio: "ignore",
    }).unref();
}

main(process.argv.slice(2)).then(
    (code) => {
        process.exitCode ||= code;
    },
    (error) => {
        const usage = error instanceof UsageError;
        console.error(usage ? `${error.message}\n\n${HELP}` : error);
        process.exitCode = 2;
    },
);
