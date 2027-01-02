import { createFollower } from "./follow";
import { addressWith, createLink } from "./link";
import { notify } from "./notice";
import { isReceiver } from "./receiver";
import type { Deck } from "./types";

/** The preview in Obsidian. Edit mode and grid lines are only for this one. */
export const isPreview = () => window !== window.parent && !isReceiver();

/** Connects a deck with its speaker view. */
export function connectDeck(
    deck: Deck,
    steps: { set(isOn: boolean): void },
    deliver: (to: string, data: unknown) => void,
) {
    const { follow, onChange } = createFollower(deck);
    const link = createLink("deck", (message) => {
        // Clicks in the notes only matter while somebody can read them.
        if (message.speaker !== undefined) steps.set(message.speaker);
        if (message.hello) link.send({ state: deck.getState() });
        if (message.follow) follow(message.follow);
        if (message.to) deliver(message.to, message.data);
    });
    onChange((isFollowing) => {
        if (!isFollowing) link.send({ state: deck.getState() });
    });
    link.send({ hello: true });

    return {
        onChange,
        /** Give something to an extension in the speaker view. */
        send: (to: string, data: unknown) => link.send({ to, data }),
        openSpeakerView: async (): Promise<void> => {
            if (isObsidian()) {
                // The browser that opens is not connected with this window.
                window.parent.postMessage(
                    { type: "slides-unleashed-speaker" },
                    "*",
                );
            } else if (!(await link.open(addressWith({ speaker: "" })))) {
                notify("The speaker view is already open in another window");
            }
        },
    };
}

function isObsidian(): boolean {
    return window.location.ancestorOrigins?.[0] === "app://obsidian.md";
}
