import type { Deck, DeckState } from "./types";

const CHANGES = [
    "slidechanged",
    "fragmentshown",
    "fragmenthidden",
    "paused",
    "resumed",
    "overviewshown",
    "overviewhidden",
];

/** Follow another window, and notice changes that did not come from there. */
export function createFollower(deck: Deck) {
    let isFollowing = false;
    return {
        follow: (state: DeckState): void => {
            isFollowing = true;
            deck.setState(state);
            isFollowing = false;
        },
        onChange: (callback: (isFollowing: boolean) => void): void => {
            for (const name of CHANGES) {
                deck.on(name, () => callback(isFollowing));
            }
        },
    };
}
