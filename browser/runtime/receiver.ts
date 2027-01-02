import { createFollower } from "./follow";
import { ownSteps } from "./notes";
import type {
    Button,
    Deck,
    DeckState,
    KeyBinding,
    ShownSlide,
    SlideIndex,
} from "./types";

/** What a copy tells the page around it */
export interface FrameMessage {
    ready?: boolean;
    hasNext?: boolean;
    slide?: ShownSlide;
    button?: Omit<Button, "onClick"> & { id: number };
    fill?: { isOn: boolean };
    /** Code of a key */
    pressed?: number;
    to?: string;
    data?: unknown;
}

/** What the page around it asks for */
export interface ShowMessage {
    state?: DeckState;
    isNext?: boolean;
    key?: number;
    step?: number;
    /** Number of a button */
    button?: number;
    go?: SlideIndex;
    bind?: KeyBinding;
    to?: string;
    data?: unknown;
}

/** What a copy of the deck in another page is for: `current`, `next` or `phone`. */
const role = () => new URLSearchParams(window.location.search).get("receiver");

/** This page is a slide in the speaker view or on a phone. */
export const isReceiver = () => role() !== null;

/** The slide in the speaker view that can be used. */
export const isSpeakerFrame = () => role() === "current";

/** Address parameters of such a copy. */
export const receiverOptions = (role: string) => ({
    receiver: role,
    controls: false,
    progress: false,
    history: false,
    transition: "none",
    backgroundTransition: "none",
    autoAnimate: false,
    autoSlide: 0,
    viewDistance: 1,
});

export const tell = (message: FrameMessage): void =>
    window.parent.postMessage({ slidesUnleashedFrame: message }, "*");

/** Buttons of extensions, which the page around it shows. */
export function createButtons() {
    const actions: (() => void)[] = [];
    return {
        /** An extension can have several, so each gets a number, from 1. */
        add({ onClick, ...button }: Button): null {
            tell({ button: { id: actions.push(onClick), ...button } });
            return null;
        },
        press: (id: number): void => actions[id - 1]?.(),
    };
}

interface Shown {
    slidesUnleashedShow?: ShowMessage;
}

interface Receiver {
    steps: {
        set: (isOn: boolean) => void;
        count: (slide: HTMLElement) => number;
    };
    deliver: (to: string, data: unknown) => void;
    press: (id: number) => void;
}

/** Shows what the page around it asks for, and tells what it shows. */
export function receive(deck: Deck, { steps, deliver, press }: Receiver): void {
    document.documentElement.classList.add("se-receiver");
    for (const slide of deck.getSlides()) {
        delete slide.dataset.transition;
        delete slide.dataset.backgroundTransition;
    }
    if (isSpeakerFrame()) steps.set(true);
    const { follow, onChange } = createFollower(deck);
    let last = "";
    const report = (followed: boolean) => {
        // The overview is only for the speaker. The audience sees the choice.
        if (deck.isOverview()) return;
        const slide = deck.getCurrentSlide();
        const state = deck.getState();
        // One movement can be several changes.
        const text = JSON.stringify(state);
        if (text === last) return;
        last = text;
        tell({
            slide: {
                state,
                followed,
                number: deck.getSlidePastCount() + 1,
                total: deck.getTotalSlides(),
                notes: notesOf(slide),
                step: (state.indexf ?? -1) + 1,
                clicks: steps.count(slide),
            },
        });
    };

    window.addEventListener(
        "message",
        ({ data, source }: MessageEvent<Shown>) => {
            const message = data?.slidesUnleashedShow;
            if (source !== window.parent || !message) return;
            const { state, isNext, key, step, button, to, go, bind } = message;
            if (key) deck.triggerKey(key);
            if (step) move(deck, step);
            if (button) press(button);
            if (go) deck.slide(go.h, go.v);
            // The window has this key. It still works after a click on the slide.
            if (bind)
                deck.addKeyBinding(bind, () => tell({ pressed: bind.keyCode }));
            if (to) deliver(to, message.data);
            if (!state) return;
            const target = isNext ? stateAfter(deck, state) : state;
            if (isNext) tell({ hasNext: target !== null });
            if (!target) return;
            follow({ ...target, overview: false });
            if (!isNext) report(true);
        },
    );
    // Only the current slide moves by itself, for example after a click.
    if (isSpeakerFrame())
        onChange((isFollowing) => isFollowing || report(false));
    tell({ ready: true });
    if (isSpeakerFrame()) report(false);
}

export function move(deck: Deck, step: number): void {
    if (step > 0) deck.next();
    else deck.prev();
}

function notesOf(slide: HTMLElement | null): string {
    const texts = [
        slide?.querySelector<HTMLElement>(".current-fragment[data-notes]")
            ?.dataset.notes,
        slide?.dataset.notes,
        ...[...(slide?.querySelectorAll("aside.notes") ?? [])].map(
            (element) => element.innerHTML,
        ),
    ];
    return texts.filter(Boolean).join("\n");
}

/** What the audience sees after the next change, or null at the end. */
function stateAfter(deck: Deck, state: DeckState): DeckState | null {
    const slide = deck.getSlide(state.indexh, state.indexv);
    const step = (state.indexf ?? -1) + 1;
    if (!slide) return null;
    if (step < ownSteps(slide)) return { ...state, indexf: step };
    const slides = deck.getSlides();
    const next = slides[slides.indexOf(slide) + 1];
    if (!next) return null;
    const { h, v } = deck.getIndices(next);
    return { ...state, indexh: h, indexv: v, indexf: -1 };
}
