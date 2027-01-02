/** What the engine needs from its surroundings. */
export interface MarkdownHost {
    vaultName: string;
    /** Address of a picture, video or drawing for a page. */
    findMediaFile(link: string): string | null;
    /** Text of a note, or of the section below a heading. */
    parseFile(link: string, heading: string | null): string | null;
    parseYaml(text: string): unknown;
}

/** Options of a deck that matter here. Others are values for `<% name %>`. */
export interface MarkdownOptions {
    separator: string;
    verticalSeparator: string;
    notesSeparator?: string;
    width: number;
    height: number;
    bg?: string;
    /** `false`: content starts at the left. */
    center?: boolean;
    /** `false`: slides have no canvas of their own. */
    enableDrop?: boolean;
    enableLinks?: boolean;
    defaultTemplate?: string | null;
    slideNumberFormat?: string;
    chartColors?: string[];
    [property: string]: unknown;
}

/** What the steps of a slide share. */
export interface SlideContext {
    host: MarkdownHost;
    options: MarkdownOptions;
    /** Number of the next grid in the deck. */
    nextGrid: number;
    /** Addresses of all files that slides show. */
    media: Set<string>;
}
