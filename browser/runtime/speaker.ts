import { stayAwake } from "./awake";
import type { Behaviors, SmallDeck } from "./behaviors";
import { toElements } from "./html";
import { addressWith, createLink } from "./link";
import { connectServer } from "./live";
import { notify } from "./notice";
import {
    type FrameMessage,
    receiverOptions,
    type ShowMessage,
} from "./receiver";
import { createStore } from "./store";
import { createIcon } from "./toolbar";
import type {
    Button,
    DeckState,
    KeyBinding,
    PageConfig,
    ShownSlide,
    WindowMessage,
} from "./types";

type Name = "window" | "pause" | "reset" | "smaller" | "larger";

const ICONS: Record<Name | "play", string> = {
    window: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    pause: '<rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>',
    play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    smaller: '<path d="M5 12h14"/>',
    larger: '<path d="M5 12h14M12 5v14"/>',
};

/** Longer names of keys that Reveal and extensions use. */
const KEYS =
    /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End|Escape|Enter|.)$/;
/** Speaker view and full screen are about the window itself. */
const OWN_KEYS = new Set(["s", "f"]);

export const isSpeakerView = () =>
    new URLSearchParams(window.location.search).has("speaker");

/** From one of the two slides */
interface Framed {
    slidesUnleashedFrame?: FrameMessage;
}

interface Settings {
    width?: unknown;
    height?: unknown;
    slidesUnleashed?: PageConfig;
}

/** Replaces the page with the current and next slide, notes and a timer. */
export function showSpeakerView(
    { width, height, slidesUnleashed }: Settings,
    behaviors: Behaviors,
): void {
    document.title = `Speaker view: ${document.title}`;
    document.body.className = "se-speaker-page";
    const view = document.createElement("main");
    view.className = "se-speaker";
    view.style.setProperty("--ratio", `${Number(width)} / ${Number(height)}`);
    const parts = `
        <header>
            <button data-do="window"><span>Audience window</span></button>
            <span class="se-speaker-tools"></span>
            <span class="se-speaker-number"></span>
            <span class="se-speaker-timer">
                <button data-do="pause" aria-label="Pause the timer"></button>
                <button data-do="reset" aria-label="Reset the timer"></button>
                <output class="se-speaker-elapsed">0:00</output>
                <span class="se-speaker-duration"></span>
            </span>
            <time></time>
        </header>
        <div class="se-speaker-current"></div>
        <aside>
            <div class="se-speaker-next"><p>End of the deck</p></div>
            <div class="se-speaker-actions"></div>
        </aside>
        <section>
            <h2>
                Notes
                <button data-do="smaller" aria-label="Smaller text"></button>
                <button data-do="larger" aria-label="Larger text"></button>
            </h2>
            <div class="se-speaker-notes"></div>
        </section>`;
    view.append(toElements(parts));
    document.body.replaceChildren(view);
    stayAwake({ always: true });
    const find = (selector: string) =>
        view.querySelector<HTMLElement>(selector);

    const [current, next] = ["current", "next"].map((name) => {
        const frame = document.createElement("iframe");
        frame.title = name === "current" ? "Current slide" : "Next slide";
        frame.src = addressWith(receiverOptions(name));
        find(`.se-speaker-${name}`).prepend(frame);
        return frame;
    });
    const show = (frame: HTMLIFrameElement, message: ShowMessage) =>
        frame.contentWindow.postMessage({ slidesUnleashedShow: message }, "*");

    let state: DeckState | null = null;
    /** The next slide can wait until the audience has the current one. */
    let timerOfNext: number;
    const showNext = () => {
        window.clearTimeout(timerOfNext);
        timerOfNext = window.setTimeout(() => {
            if (state) show(next, { state, isNext: true });
        }, 60);
    };
    const link = createLink("speaker", (message) => {
        if (message.state) show(current, { state: message.state });
        if (message.hello && state) link.send({ speaker: true, follow: state });
        if (message.to) pass(message);
    });
    window.addEventListener("pagehide", () => link.send({ speaker: false }));
    const pass = (message: WindowMessage) => {
        if (message.to) behaviors.deliver(message.to, message.data);
        show(current, message);
    };
    const addButton = (
        { icon, label, key, description }: Omit<Button, "onClick">,
        onClick: () => void,
    ) => {
        const button = document.createElement("button");
        button.type = "button";
        button.append(createIcon(icon));
        if (description) {
            const text = document.createElement("span");
            for (const [name, content] of Object.entries({
                label,
                description,
            })) {
                const line = document.createElement("span");
                line.className = `se-speaker-${name}`;
                line.textContent = content;
                text.append(line);
            }
            button.append(text);
        } else {
            button.title = key ? `${label} (${key})` : label;
            button.setAttribute("aria-label", label);
        }
        button.addEventListener("click", onClick);
        find(description ? ".se-speaker-actions" : ".se-speaker-tools").append(
            button,
        );
        return button;
    };

    /** Keys of extensions in this window: what to do, and how to list them. */
    const keys = new Map<number, { bind: KeyBinding; callback: () => void }>();
    /** As much of Reveal as an extension in this window can use. */
    const deck: SmallDeck & { slide(h: number, v?: number): void } = {
        getRevealElement: () => document.body,
        getState: () => state ?? {},
        slide: (h, v = 0) => show(current, { go: { h, v } }),
        isPrintView: () => false,
        addKeyBinding: (bind, callback) =>
            keys.set(bind.keyCode, { bind, callback }),
        removeKeyBinding: (keyCode) => keys.delete(keyCode),
        // The current slide is in its own page.
        getCurrentSlide: () => null,
        on() {},
        off() {},
    };
    behaviors.start(deck, {
        store: createStore(slidesUnleashed ?? {}),
        slides: slidesUnleashed?.slides ?? [],
        live: slidesUnleashed?.live,
        speaker: "window",
        addButton: (_id, { onClick, ...button }) => addButton(button, onClick),
        send: (to, data) => link.send({ to, data }),
    });
    const server = connectServer(slidesUnleashed, "speaker", pass);

    const fromFrame = {
        slide({ followed, ...slide }: ShownSlide): void {
            const isFirst = state === null;
            state = slide.state;
            find(".se-speaker-number").textContent =
                `${slide.number} / ${slide.total}`;
            showNotes(find(".se-speaker-notes"), slide);
            showNext();
            server.report(slide);
            // An open deck decides where to start.
            if (isFirst) link.send({ speaker: true, hello: true });
            else if (!followed) link.send({ follow: state });
        },
        button({ id, ...button }: Required<FrameMessage>["button"]): void {
            addButton(button, () => {
                // It may have a field to type in.
                current.focus();
                show(current, { button: id });
            });
        },
        fill({ isOn }: Required<FrameMessage>["fill"]): void {
            view.classList.toggle("is-filled", isOn);
            if (isOn) current.focus();
        },
        ready(): void {
            for (const { bind } of keys.values()) show(current, { bind });
        },
        pressed: (keyCode: number): void => keys.get(keyCode)?.callback(),
    };
    window.addEventListener(
        "message",
        ({ data, source }: MessageEvent<Framed>) => {
            const message = data?.slidesUnleashedFrame;
            if (!message) return;
            if (source === next.contentWindow) {
                if (message.ready) showNext();
                if ("hasNext" in message) next.hidden = !message.hasNext;
            } else if (source === current.contentWindow) {
                if (message.to) link.send(message);
                const { slide, button, fill, ready, pressed } = message;
                if (slide) fromFrame.slide(slide);
                if (button) fromFrame.button(button);
                if (fill) fromFrame.fill(fill);
                if (ready) fromFrame.ready();
                if (pressed) fromFrame.pressed(pressed);
            }
        },
    );

    const timer = createTimer(view, slidesUnleashed?.duration);
    const resize = (factor: number) => {
        const notes = find(".se-speaker-notes") as HTMLElement;
        const size = Number.parseFloat(notes.style.fontSize || "20") * factor;
        notes.style.fontSize = `${Math.min(60, Math.max(12, size))}px`;
    };
    const actions: Record<Name, () => unknown> = {
        window: async () => {
            if (!(await link.open(addressWith({})))) {
                notify("The slides are already open in another window");
            }
        },
        pause: timer.toggle,
        reset: timer.reset,
        smaller: () => resize(1 / 1.15),
        larger: () => resize(1.15),
    };
    for (const button of view.querySelectorAll<HTMLButtonElement>(
        "[data-do]",
    )) {
        const name = button.dataset.do as Name;
        button.type = "button";
        button.title = button.getAttribute("aria-label") ?? "";
        button.prepend(createIcon(ICONS[name]));
        button.addEventListener("click", () => {
            button.blur();
            actions[name]();
        });
    }
    window.addEventListener("keydown", (event) => {
        const { key, keyCode, ctrlKey, metaKey, altKey } = event;
        if (ctrlKey || metaKey || altKey || !KEYS.test(key)) return;
        if (OWN_KEYS.has(key.toLowerCase())) return;
        event.preventDefault();
        const own = keys.get(keyCode);
        if (own) return own.callback();
        current.focus();
        show(current, { key: keyCode });
    });
}

/** All notes, with the part for this click in front. */
function showNotes(
    place: HTMLElement,
    { notes, step, clicks }: Omit<ShownSlide, "followed">,
): void {
    if (place.dataset.notes !== notes) {
        place.dataset.notes = notes;
        const shown = notes || "<p>No notes on this slide.</p>";
        place.replaceChildren(toElements(shown));
        place.scrollTop = 0;
    }
    place.classList.toggle("is-empty", !notes);
    place.classList.toggle("has-steps", clicks > 0);
    const now = String(Math.min(step, clicks));
    const parts = [...place.querySelectorAll<HTMLElement>("[data-se-step]")];
    for (const part of parts) {
        part.classList.toggle("is-current", part.dataset.seStep === now);
    }
    if (clicks > 0) {
        const shown = parts.filter((part) => part.matches(".is-current"));
        shown.at(-1)?.scrollIntoView({ block: "nearest" });
        shown[0]?.scrollIntoView({ block: "nearest" });
    }
}

function createTimer(view: HTMLElement, duration?: number) {
    const elapsed = view.querySelector<HTMLElement>(".se-speaker-elapsed");
    const clock = view.querySelector("time");
    const button = view.querySelector<HTMLElement>("[data-do=pause]");
    let seconds = 0;
    let running = true;
    let last = Date.now();
    if (duration) {
        view.querySelector(".se-speaker-duration").textContent =
            `of ${format(duration)}`;
    }
    const update = () => {
        const now = Date.now();
        if (running) seconds += (now - last) / 1000;
        last = now;
        elapsed.textContent = format(seconds);
        const share = duration ? seconds / duration : 0;
        elapsed.dataset.state =
            share >= 1 ? "over" : share >= 0.9 ? "late" : "";
        clock.textContent = new Date(now).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    };
    update();
    window.setInterval(update, 500);
    return {
        toggle: (): void => {
            update();
            running = !running;
            const label = running ? "Pause the timer" : "Start the timer";
            button.setAttribute("aria-label", label);
            button.title = label;
            button.replaceChildren(
                createIcon(running ? ICONS.pause : ICONS.play),
            );
        },
        reset: (): void => {
            seconds = 0;
            last = Date.now();
            update();
        },
    };
}

function format(seconds: number): string {
    const total = Math.floor(seconds);
    const pad = (n: number) => String(n).padStart(2, "0");
    const [h, m, s] = [
        Math.floor(total / 3600),
        Math.floor(total / 60) % 60,
        total % 60,
    ];
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
