import { isPreview } from "./present";
import { isReceiver } from "./receiver";
import type { DeckState, PageConfig } from "./types";

/** What a phone does, and for which extension that is */
export interface RemoteMessage {
    step?: number;
    to?: string;
    data?: unknown;
}

/** What a phone shows */
interface Report {
    state: DeckState;
    number: number;
    total: number;
    laser?: boolean;
}

/**
 * Connects a page with the server, which tells when a note has changed and
 * what a phone does. Exported decks have no server.
 */
export function connectServer(
    { live, path }: PageConfig,
    role: string,
    onRemote: (message: RemoteMessage) => void,
): { report(next: Report): void } {
    const { search, pathname } = window.location;
    // Slides inside of notes are only pictures.
    const isStill =
        search.includes("print-pdf") || pathname.startsWith("/embed/");
    if (!live || isStill || isReceiver()) return { report() {} };
    const events = new EventSource(`${live}?role=${role}`);
    events.addEventListener("reload", () => {
        // The preview pane in Obsidian reloads its frame itself.
        if (!isPreview()) window.location.reload();
    });
    let isWatched = false;
    let state: Report | null = null;
    const send = () => {
        if (!isWatched || !state) return;
        fetch(`${live}/state`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, ...state }),
        }).catch((error) => console.error("Cannot reach the server", error));
    };
    events.addEventListener("remote", ({ data }: MessageEvent<string>) => {
        const message = JSON.parse(data) as RemoteMessage & {
            watch?: boolean;
        };
        if (message.watch !== undefined) {
            isWatched = message.watch;
            send();
        } else onRemote(message);
    });
    return {
        /** Tell a connected phone what is shown. */
        report(next) {
            state = next;
            send();
        },
    };
}
