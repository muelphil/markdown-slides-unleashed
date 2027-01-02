/** Name of the messages about videos and sounds, next to those of extensions. */
export const MEDIA = "media";

const SELECTOR = "video, audio";
/** Seconds that two windows may differ without a jump. */
const TOLERANCE = 0.5;

/**
 * What the speaker does with a video also happens for the audience. The copy
 * in the speaker view has no sound, because both would be heard.
 */
export function shareMedia(deck, tell) {
    const root = deck.getRevealElement();
    for (const element of root.querySelectorAll(SELECTOR)) element.muted = true;
    // Reveal also starts and stops videos, but does so in both windows.
    let used = null;
    const use = ({ target }) => {
        used = target.closest?.(SELECTOR) ?? null;
    };
    const share = ({ target }) => {
        if (target !== used || target.ended) return;
        const slide = target.closest("section");
        const { h, v } = deck.getIndices(slide);
        const index = [...slide.querySelectorAll(SELECTOR)].indexOf(target);
        tell({
            to: MEDIA,
            data: {
                h,
                v,
                index,
                isPlaying: !target.paused,
                time: target.currentTime,
            },
        });
    };
    // These events do not bubble.
    for (const name of ["pointerdown", "keydown"]) {
        root.addEventListener(name, use, true);
    }
    for (const name of ["play", "pause", "seeked"]) {
        root.addEventListener(name, share, true);
    }
    deck.on("slidechanged", () => {
        used = null;
    });
}

/** Does the same with the video of the audience. */
export function followMedia(deck, { h, v, index, isPlaying, time }) {
    const element = deck.getSlide(h, v)?.querySelectorAll(SELECTOR)[index];
    if (!element) return;
    if (Math.abs(element.currentTime - time) > TOLERANCE) {
        element.currentTime = time;
    }
    if (!isPlaying) {
        element.pause();
        return;
    }
    element.muted = element.defaultMuted;
    element.play()?.catch(() => {
        // Browsers only allow sound after a click or key in this window.
        element.muted = true;
        element.play()?.catch(() => {});
    });
}
