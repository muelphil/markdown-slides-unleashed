// Which slide a deck in an iframe shows.
import { onBeforeUnmount, onMounted, ref } from "vue";

/**
 * The deck is on the same website, so its position can be read. Its slides
 * work before its pictures and videos are there, so do not wait for those.
 */
export function followDeck(frame) {
    const slide = ref("0/0");
    let followed;
    let timer;

    const deck = () => {
        try {
            const reveal = frame.value?.contentWindow?.Reveal;
            return reveal?.isReady?.() ? reveal : null;
        } catch {
            return null; // `vitepress dev` serves decks from another port.
        }
    };
    const follow = () => {
        const reveal = deck();
        if (!reveal || reveal === followed) return;
        followed = reveal;
        const show = () => {
            const { h, v } = reveal.getIndices();
            slide.value = `${h ?? 0}/${v ?? 0}`;
        };
        reveal.on("slidechanged", show);
        show();
    };
    onMounted(() => {
        timer = setInterval(follow, 200);
    });
    onBeforeUnmount(() => clearInterval(timer));

    /** From now on, keys go to the slides, and so does the one just pressed. */
    const focus = (event) => {
        frame.value?.focus({ preventScroll: true });
        if (event?.keyCode) deck()?.triggerKey(event.keyCode);
    };
    const go = (key) => {
        deck()?.slide(...key.split("/").map(Number));
        focus();
    };
    return { slide, go, focus };
}
