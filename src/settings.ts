import { DEFAULT_THEME } from "./core/resources/theme";

/** With the cheat sheet, the themes and the example deck. */
export const DOCUMENTATION =
    "https://muelphil.github.io/markdown-slides-unleashed/guide/getting-started";

/** What users set for all decks. Saved as `data.json` in the plugin's folder. */
export interface Settings {
    // Server and export
    port: string;
    host: string;
    /** Start the server with Obsidian. */
    autoStart: boolean;
    /** Show changes as soon as a note is saved. */
    autoReload: boolean;
    /** Folder in the vault. */
    exportDirectory: string;

    // Look
    /** Theme of decks that name none. */
    theme: string;
    highlightTheme: string;
    transition: string;
    transitionSpeed: string;
    /** Off: slides change at once, whatever themes and slides ask for. */
    transitions: boolean;
    /** Off: content starts at the left. */
    center: boolean;
    /** Each slide has a canvas that `<grid>` places things on. */
    enableDrop: boolean;

    // Writing
    mathEngine: "katex" | "mathjax";
    diagramRenderer: "pele" | "mermaid";
    /** Patterns between slides. Empty for the usual lines. */
    separator: string;
    verticalSeparator: string;
    /** Names of scripts, with commas. */
    scripts: string;
    remoteScripts: string;
    /** Moment format of dates that are printed without one. */
    dateFormat: string;
    /** Understand `{% if %}` as well as `<!--if-->`. */
    liquidTags: boolean;
    /** Defaults for the deck property `footnotes`. */
    footnoteNumbering: "slide" | "deck";
    footnoteFooter: boolean;
    /** Default for the deck property `citations`. */
    citationStyle: "text" | "number" | "footnote" | "both";
    referenceAuthors: "all" | "short";

    // Presenting
    /** Corner with the buttons, such as `bottomleft`, or `none`. */
    toolbar: string;
    /** `[click]` in speaker notes takes a click while they are open. */
    noteSteps: boolean;
    /** `%%comments%%` on their own lines are speaker notes. */
    commentNotes: boolean;
    /** Each note of a slide takes a click, as with `[click]`. */
    noteClicks: boolean;
    /** `##` and `###` start slides, without a separator. */
    splitAtHeadings: boolean;
    /** Extensions that are on unless a deck turns them off, by id. */
    extensions: Record<string, boolean>;
    /** Options of extensions, by id. */
    extensionOptions: Record<string, Record<string, unknown>>;

    // Editor and preview
    paneMode: "split" | "tab" | "sidebar";
    showGrid: boolean;
    editMode: boolean;
    /** Suggest commands and values while typing. */
    autoComplete: boolean;
    /** Show templates and components with pictures while they are typed. */
    suggestPictures: boolean;
    /** Show results of values and citations while writing. */
    editorPreviews: boolean;
    /** Color commands in the editor by what they do. Gray when off. */
    editorColors: boolean;

    // Folders and files in the vault
    /** Stylesheets and scripts for decks without a theme folder. */
    assetsDirectory: string;
    /** One subfolder for each theme. */
    themesDirectory: string;
    /** Components that every theme can use. */
    componentsDirectory: string;
    /** Note or YAML file with properties for all decks. */
    defaultsFile: string;
    /** Where citations are looked up. */
    citationsDirectory: string;
    /** Scripts that add behavior. */
    extensionsDirectory: string;
}

export const DEFAULT_SETTINGS: Settings = {
    port: "3000",
    host: "localhost",
    autoStart: true,
    autoReload: true,
    exportDirectory: "/export",

    theme: DEFAULT_THEME,
    highlightTheme: "zenburn",
    transition: "none",
    transitionSpeed: "default",
    transitions: true,
    center: true,
    enableDrop: true,

    mathEngine: "katex",
    diagramRenderer: "pele",
    separator: "",
    verticalSeparator: "",
    scripts: "",
    remoteScripts: "",
    dateFormat: "YYYY-MM-DD",
    liquidTags: true,
    footnoteNumbering: "slide",
    footnoteFooter: true,
    citationStyle: "text",
    referenceAuthors: "all",

    toolbar: "bottomleft",
    noteSteps: true,
    commentNotes: true,
    noteClicks: false,
    splitAtHeadings: false,
    extensions: {
        "citation-keys": true,
        captions: true,
        laser: true,
        "slide-menu": true,
        whiteboard: true,
        "phone-remote": true,
    },
    extensionOptions: {},

    paneMode: "split",
    showGrid: false,
    editMode: false,
    autoComplete: true,
    suggestPictures: true,
    editorPreviews: true,
    editorColors: false,

    assetsDirectory: "assets",
    themesDirectory: "",
    componentsDirectory: "",
    defaultsFile: "",
    citationsDirectory: "",
    extensionsDirectory: "",
};

/** Settings as an earlier version may have written them. */
export type SavedSettings = Partial<Omit<Settings, "autoComplete">> & {
    autoComplete?: boolean | string;
};

/** What is known is taken over. Anything else gets its default. */
export function readSettings(saved: SavedSettings | null): Settings {
    const known = Object.entries(saved ?? {}).filter(
        ([name, value]) => name in DEFAULT_SETTINGS && value !== null,
    );
    return {
        ...DEFAULT_SETTINGS,
        ...Object.fromEntries(known),
        assetsDirectory:
            saved?.assetsDirectory || DEFAULT_SETTINGS.assetsDirectory,
        // It was only on or off before.
        toolbar: toolbarPlace(saved?.toolbar) ?? "none",
        // It had several ways to be on before.
        autoComplete: ![false, "never"].includes(saved?.autoComplete ?? true),
        // New extensions keep their default when others were changed before.
        extensions: { ...DEFAULT_SETTINGS.extensions, ...saved?.extensions },
    };
}

/** Folders in an export. Files of a user must not end up in them. */
const TAKEN = ["css", "dist", "plugin"];

/** Says what is wrong with a name for the assets folder, or null. */
export function checkAssetsDirectory(name: string): string | null {
    if (!name) return "The assets directory needs a name";
    return TAKEN.includes(name)
        ? `“${name}” is a folder of the plugin. Choose another name`
        : null;
}

/** The corner for the buttons of a presentation, or null for no buttons. */
export function toolbarPlace(value: boolean | string | undefined) {
    const text = String(value ?? true).toLowerCase();
    if (["false", "none", "off"].includes(text)) return null;
    const vertical = text.includes("top") ? "top" : "bottom";
    return `${vertical}${text.includes("right") ? "right" : "left"}`;
}
