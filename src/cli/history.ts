import { spawnSync } from "node:child_process";
import path from "node:path";

const git = (file: string, ...args: string[]): string | null => {
    const { status, stdout } = spawnSync("git", args, {
        cwd: path.dirname(file),
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "ignore"],
    });
    return status === 0 ? stdout.trim() : null;
};

/** The day on which a file came into its repository, such as `2026-03-01`. */
export function addedOn(file: string): string | undefined {
    // Without the whole history, all files seem to come from its first commit.
    if (git(file, "rev-parse", "--is-shallow-repository") !== "false") {
        return undefined;
    }
    const days = git(
        file,
        "log",
        "--diff-filter=A",
        "--no-renames",
        "--format=%cs",
        "--",
        path.basename(file),
    );
    return days?.split("\n").at(-1) || undefined;
}
