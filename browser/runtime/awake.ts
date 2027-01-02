import type { Deck } from "./types";

/** Also true for the full screen of the browser itself, with F11. */
const FULL_SCREEN = "(display-mode: fullscreen)";

/** Keep the screen on, always or only in full screen. */
export function stayAwake({ always }: { always: boolean }): void {
    if (!navigator.wakeLock) return;
    const fullScreen = window.matchMedia(FULL_SCREEN);
    let lock: WakeLockSentinel | null = null;
    const refresh = async () => {
        const isNeeded =
            always || fullScreen.matches || document.fullscreenElement;
        if (!isNeeded) {
            await lock?.release();
            lock = null;
        } else if (!document.hidden && (!lock || lock.released)) {
            // A low battery can forbid it.
            lock = await navigator.wakeLock
                .request("screen")
                .catch((): null => null);
        }
    };
    const update = (): void => void refresh();
    fullScreen.addEventListener("change", update);
    document.addEventListener("fullscreenchange", update);
    // Browsers let go of it while the window is hidden.
    document.addEventListener("visibilitychange", update);
    update();
}

/** The key F only starts it, but touch screens have no Escape to leave. */
export function toggleFullScreen(deck: Deck): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else deck.triggerKey(70);
}
