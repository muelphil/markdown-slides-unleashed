import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { readSettings, type SavedSettings, type Settings } from "../settings";
import { type Collection, readCollection } from "./collection";
import { UsageError } from "./usage";

export { UsageError } from "./usage";

export const HELP = `Present Markdown notes without Obsidian.

  slides-unleashed serve [deck.md]      Show a deck and reload it on changes
  slides-unleashed check <deck.md…>     List problems, exit with 1 on errors
  slides-unleashed build <deck.md…>     Write a folder that works offline
  slides-unleashed build <folder>       Write a website of all presentations in it
  slides-unleashed install <deck.md…>   Get the themes that decks name by their address
                                   on GitHub. Needs git
  slides-unleashed pictures <deck.md>   Save every slide as PNG, with overviews, and
                                   list what does not fit. Needs Chrome or Edge

Options
  --root <folder>       Folder that links are resolved in. The default is the
                        vault around the deck, or the current folder.
  --config <file>       JSON settings. The default is the plugin's data.json.
  --themes <folder>     Folder with themes, inside the root (Themes)
  --theme <name>        Theme for decks that name none
  --components <folder> Folder with components, inside the root
  --assets <folder>     Folder with the built plugin
  --port <number>       Port for serve (3000)
  --open                Open the browser
  --out <folder>        Where build and pictures write to (export, pictures)
  --shared              Build all decks into one folder, as <deck>.html, with one
                        copy of the libraries. For websites
  --site                Like --shared, with a start page: the only deck, or a
                        list of all
  --slides <numbers>    Slides for pictures, such as 3 or 1,4-6 (all)
  --sheet <file>        Also save the pictures as one .webp or .png, two in a row.
                        As preview.webp in a theme, "Choose theme" shows it
  --browser <file>      Chrome or Edge, when pictures cannot find it
  --json                Print the result of check as JSON
`;

export type Command = "serve" | "check" | "build" | "install" | "pictures";

export interface CliOptions {
    command: Command;
    root: string;
    assets: string;
    /** Deck paths relative to the root, with forward slashes. */
    decks: string[];
    /** Instead of single decks: all in a folder. Paths as in `decks`. */
    collection?: Collection;
    out: string;
    open: boolean;
    shared: boolean;
    site: boolean;
    json: boolean;
    slides?: string;
    sheet?: string;
    browser?: string;
    settings: Settings;
}

const COMMANDS: Command[] = ["serve", "check", "build", "install", "pictures"];
/** A file that is only in a built folder. */
const RUNTIME = "plugin/runtime.js";
const PLUGIN = "plugins/slides-unleashed";
/** Files that Obsidian writes into the settings folder of each vault. */
const VAULT_FILES = ["app.json", "core-plugins.json", "workspace.json"];

export function readOptions(argv: string[], scriptFolder: string): CliOptions {
    const { values, positionals } = parse(argv);
    const [command, ...files] = positionals;
    if (!COMMANDS.includes(command as Command)) {
        throw new UsageError(
            command ? `Unknown command "${command}"` : "Missing command",
        );
    }
    if (files.length === 0 && command !== "serve") {
        throw new UsageError(`${command} needs at least one deck`);
    }
    const { site = false } = values;
    const root = path.resolve(
        values.root ?? findVault(files[0] ? path.dirname(files[0]) : "."),
    );
    const settings: Settings = {
        ...loadSettings(values.config, root),
        ...(values.port ? { port: values.port } : {}),
        ...(values.theme ? { theme: values.theme } : {}),
        ...(values.components
            ? { componentsDirectory: values.components }
            : {}),
    };
    settings.themesDirectory =
        values.themes || settings.themesDirectory || "Themes";
    const out = path.resolve(
        values.out ?? (command === "pictures" ? "pictures" : "export"),
    );
    const collection = findCollection(command as Command, files, root, [
        out,
        ...[
            settings.themesDirectory,
            settings.componentsDirectory,
            settings.assetsDirectory,
            settings.citationsDirectory,
            // These can be next to the presentations, too.
        ].flatMap((name) => (name ? [path.join(root, name), `./${name}`] : [])),
    ]);
    return {
        command: command as Command,
        root,
        assets: findAssets(values.assets, root, scriptFolder),
        decks:
            collection?.presentations.map(({ deck }) => deck) ??
            files.map((file) => deckPath(file, root)),
        collection,
        out,
        open: values.open ?? false,
        shared: site || collection !== undefined || (values.shared ?? false),
        site: site || collection !== undefined,
        json: values.json ?? false,
        slides: values.slides,
        sheet: values.sheet,
        browser: values.browser,
        settings,
    };
}

function parse(argv: string[]) {
    try {
        return parseArgs({
            args: argv,
            allowPositionals: true,
            options: {
                root: { type: "string" },
                config: { type: "string" },
                themes: { type: "string" },
                components: { type: "string" },
                assets: { type: "string" },
                port: { type: "string" },
                out: { type: "string" },
                open: { type: "boolean" },
                shared: { type: "boolean" },
                site: { type: "boolean" },
                json: { type: "boolean" },
                slides: { type: "string" },
                sheet: { type: "string" },
                theme: { type: "string" },
                browser: { type: "string" },
            },
        });
    } catch (error) {
        throw new UsageError((error as Error).message);
    }
}

function findVault(start: string): string {
    let folder = path.resolve(start);
    while (!configFolder(folder)) {
        const parent = path.dirname(folder);
        if (parent === folder) return process.cwd();
        folder = parent;
    }
    return folder;
}

/** Usually `.obsidian`, but Obsidian lets users choose another name. */
function configFolder(vault: string): string | undefined {
    return folderNames(vault)
        .filter((name) => name.startsWith("."))
        .map((name) => path.join(vault, name))
        .find((folder) =>
            VAULT_FILES.some((file) => existsSync(path.join(folder, file))),
        );
}

function folderNames(folder: string): string[] {
    try {
        return readdirSync(folder, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map(({ name }) => name);
    } catch {
        // Not every folder above a deck can be read.
        return [];
    }
}

/** The plugin's folder in a vault, if this is one. */
function pluginFolder(root: string): string | undefined {
    const folder = configFolder(root);
    return folder && path.join(folder, PLUGIN);
}

function findAssets(
    chosen: string | undefined,
    root: string,
    scriptFolder: string,
): string {
    const candidates = chosen
        ? [path.resolve(chosen)]
        : [scriptFolder, pluginFolder(root)];
    const found = candidates.find(
        (folder) => folder && existsSync(path.join(folder, RUNTIME)),
    );
    if (!found) {
        throw new UsageError(
            "Cannot find the files of the plugin. Name their folder with --assets",
        );
    }
    return found;
}

/** A folder stands for the presentations in it. */
function findCollection(
    command: Command,
    files: string[],
    root: string,
    ignored: string[],
): Collection | undefined {
    const folder = files
        .map((file) => find(file, root))
        .find((file) => file && statSync(file).isDirectory());
    if (!folder) return undefined;
    if (files.length > 1) {
        throw new UsageError("Name one folder, or decks, but not both");
    }
    if (command === "serve" || command === "pictures") {
        throw new UsageError(`${command} needs a deck, not a folder`);
    }
    const { title, presentations } = readCollection(folder, ignored);
    return {
        title,
        presentations: presentations.map((presentation) => ({
            ...presentation,
            deck: deckPath(path.join(folder, presentation.deck), root),
        })),
    };
}

function find(file: string, root: string): string | undefined {
    return [path.resolve(file), path.resolve(root, file)].find((candidate) =>
        existsSync(candidate),
    );
}

function deckPath(file: string, root: string): string {
    const absolute = find(file, root);
    if (!absolute) throw new UsageError(`Cannot find ${file}`);
    const relative = path.relative(root, absolute);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new UsageError(`${file} is outside of ${root}`);
    }
    return relative.split(path.sep).join("/");
}

function loadSettings(file: string | undefined, root: string): Settings {
    const plugin = pluginFolder(root);
    const source = file
        ? path.resolve(file)
        : plugin && path.join(plugin, "data.json");
    if (!source || !existsSync(source)) {
        if (file) throw new UsageError(`Cannot find ${file}`);
        return readSettings(null);
    }
    const data = JSON.parse(readFileSync(source, "utf-8")) as SavedSettings;
    return readSettings(data);
}
