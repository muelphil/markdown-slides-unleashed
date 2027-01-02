import { readdirSync } from "node:fs";
import type { SlidesHost } from "../../platform/host";

/** Stylesheets with colors for code. */
export function highlightThemes({ folders }: SlidesHost): string[] {
    const files = folders.highlight.flatMap((folder) =>
        stylesheets(folder).filter((file) =>
            /highlight|hljs/.test(`${folder}/${file}`),
        ),
    );
    return [...new Set(files)];
}

function stylesheets(folder: string): string[] {
    try {
        return readdirSync(folder).filter((file) => file.endsWith(".css"));
    } catch {
        return [];
    }
}
