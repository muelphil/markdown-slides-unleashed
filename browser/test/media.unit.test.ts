import { followMedia, shareMedia } from "../runtime/media.js";

function video() {
    return {
        muted: false,
        defaultMuted: false,
        paused: true,
        ended: false,
        currentTime: 0,
        play: jest.fn(() => Promise.resolve()),
        pause: jest.fn(),
        closest: (selector: string): unknown =>
            selector === "section" ? slide : clip,
    };
}
let clip: ReturnType<typeof video>;
const slide = { querySelectorAll: () => [clip] };

beforeEach(() => {
    clip = video();
});

test("the speaker shares only what they do with a video", () => {
    const listeners: Record<string, (event: object) => void> = {};
    const deck = {
        getRevealElement: () => ({
            querySelectorAll: () => [clip],
            addEventListener: (name: string, run: () => void) => {
                listeners[name] = run;
            },
        }),
        getIndices: () => ({ h: 2, v: 0 }),
        on: jest.fn(),
    };
    const tell = jest.fn();
    shareMedia(deck, tell);
    expect(clip.muted).toBe(true);
    // Reveal starts it in both windows.
    listeners.play({ target: clip });
    expect(tell).not.toHaveBeenCalled();
    listeners.pointerdown({ target: clip });
    Object.assign(clip, { paused: false, currentTime: 3 });
    listeners.play({ target: clip });
    expect(tell).toHaveBeenCalledWith({
        to: "media",
        data: { h: 2, v: 0, index: 0, isPlaying: true, time: 3 },
    });
});

test("the video of the audience follows, without sound if it has to", async () => {
    const deck = { getSlide: () => slide };
    const message = { h: 2, v: 0, index: 0, isPlaying: true, time: 3 };
    clip.play.mockReturnValueOnce(Promise.reject(new Error("not allowed")));
    followMedia(deck, message);
    await Promise.resolve();
    expect(clip.currentTime).toBe(3);
    expect(clip.muted).toBe(true);
    expect(clip.play).toHaveBeenCalledTimes(2);
    followMedia(deck, { ...message, isPlaying: false, time: 3.2 });
    expect(clip.pause).toHaveBeenCalled();
    expect(clip.currentTime).toBe(3);
});
