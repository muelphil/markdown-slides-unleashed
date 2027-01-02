/**
 * Finds the file that a link means, as Obsidian does: by its path, or by its
 * name alone. The list of files is read once, and each answer is remembered.
 */
export class FileLookup {
    private readonly answers = new Map<string, string | null>();
    private index: { files: string[]; byName: Map<string, string[]> } | null =
        null;
    /** Of files with the same name, links mean the one in here. */
    private folder = "";

    /** @param ignored Folder with copies, such as exported decks. */
    constructor(
        private readonly list: () => string[],
        private readonly ignored = "",
    ) {}

    files(): string[] {
        return this.read().files;
    }

    /** Files have come or gone. */
    clear(): void {
        this.index = null;
        this.answers.clear();
    }

    /** @returns Whether links can lead to other files now. */
    prefer(folder: string): boolean {
        const next = folder === "." || folder === "" ? "" : `${folder}/`;
        if (next === this.folder) return false;
        this.folder = next;
        this.answers.clear();
        return true;
    }

    find(link: string): string | null {
        let answer = this.answers.get(link);
        if (answer === undefined) {
            answer = this.search(
                link
                    .replace(/^\[\[([\s\S]*)\]\]$/, "$1")
                    .trim()
                    .replaceAll("%20", " "),
            );
            this.answers.set(link, answer);
        }
        return answer;
    }

    private read() {
        if (!this.index) {
            const files = this.list();
            const byName = new Map<string, string[]>();
            for (const file of files) {
                if (this.ignored && file.startsWith(`${this.ignored}/`)) {
                    continue;
                }
                const name = file.slice(file.lastIndexOf("/") + 1);
                const same = byName.get(name);
                if (same) same.push(file);
                else byName.set(name, [file]);
            }
            this.index = { files, byName };
        }
        return this.index;
    }

    private search(path: string): string | null {
        if (!path) return null;
        // Excalidraw exports a picture next to each drawing.
        const endings = /\.excalidraw$/i.test(path)
            ? [".svg", ".png", ".light.svg", ".light.png", ".md", ""]
            : ["", ".md"];
        for (const ending of endings) {
            const hits = this.ending(path + ending);
            const near = hits.filter((file) => file.startsWith(this.folder));
            if (hits.length > 0) return shortest(near.length > 0 ? near : hits);
        }
        // The beginning of a name, or a part of a path, is better than nothing.
        const { byName } = this.read();
        const parts = [...byName.values()]
            .flat()
            .filter((file) => file.includes(path));
        return parts.length > 0 ? shortest(parts) : null;
    }

    /** Files with this path, or with it at the end of theirs. */
    private ending(path: string): string[] {
        const name = path.slice(path.lastIndexOf("/") + 1);
        const same = this.read().byName.get(name) ?? [];
        const end = `/${path.replace(/^\.?\//, "")}`;
        return same.filter((file) => `/${file}`.endsWith(end));
    }
}

function shortest(files: string[]): string {
    return files.reduce((best, file) =>
        file.length < best.length ? file : best,
    );
}
