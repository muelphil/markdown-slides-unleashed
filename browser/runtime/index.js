import { prepareAhead } from "./ahead.js";
import { matchElements } from "./animate.js";
import { stayAwake, toggleFullScreen } from "./awake.js";
import { keepBackgroundClasses } from "./backgrounds.js";
import { createBehaviors } from "./behaviors.js";
import { styleCharts } from "./charts.js";
import { stepThroughCode } from "./code.js";
import { renderDiagrams } from "./diagrams.js";
import { fitDiagrams } from "./fit.js";
import { fitTexts } from "./fitText.js";
import { connectServer } from "./live.js";
import { markParts } from "./marks.js";
import { followMedia, MEDIA, shareMedia } from "./media.js";
import { createNoteSteps } from "./notes.js";
import { tagBackground, withDefaults } from "./options.js";
import { createOverlay } from "./overlay.js";
import { connectDeck, isPreview } from "./present.js";
import { connectPane, showProblems } from "./preview.js";
import { printWhenReady } from "./print.js";
import {
    createButtons,
    isReceiver,
    isSpeakerFrame,
    move,
    receive,
    tell,
} from "./receiver.js";
import { placeSlides } from "./slides.js";
import { isSpeakerView, showSpeakerView } from "./speaker.js";
import { keepTitles } from "./sticky.js";
import { createStore } from "./store.js";
import { createToolbar } from "./toolbar.js";

const ICONS = {
    fullScreen:
        '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    overview:
        '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    speaker:
        '<path d="M8.8 20v-4.1l1.9.2a2.3 2.3 0 0 0 2.164-2.1V8.3A5.37 5.37 0 0 0 2 8.25c0 2.8.656 3.054 1 4.55a5.77 5.77 0 0 1 .029 2.758L2 20"/><path d="M19.8 17.8a7.5 7.5 0 0 0 .003-10.603"/><path d="M17 15a3.5 3.5 0 0 0-.025-4.975"/>',
};

/**
 * Browser half of Slides Unleashed. The page passes what the compiler knows
 * about each slide in `slidesUnleashed`, one of its options for Reveal.
 */
const behaviors = createBehaviors();
let toolbar = null;

window.SlidesUnleashed = {
    id: "slides-unleashed",

    /** Register `{ id, options, setup(context) }` before the deck starts. */
    use: (behavior) => behaviors.add(behavior),

    isPreview,

    /** Show the deck, or the speaker view when the address asks for it. */
    start(options) {
        tagBackground();
        const settings = withDefaults(options);
        if (isSpeakerView()) {
            showSpeakerView(settings, behaviors);
            return;
        }
        placeSlides(document);
        window.Reveal.initialize(settings);
    },

    async init(deck) {
        const settings = deck.getConfig();
        const config = settings.slidesUnleashed ?? {};
        const root = deck.getRevealElement();
        const printing = deck.isPrintView();
        const interactive = !printing && !isReceiver();
        settings.autoAnimateMatcher ??= matchElements;
        if (printing) printWhenReady(deck, root);
        styleCharts(root);
        markParts(root);
        createOverlay(deck, config);
        const restoreBackgroundClasses = keepBackgroundClasses(root);
        root.classList.toggle("se-preview", isPreview());
        root.classList.toggle("se-still", config.transitions === false);
        if (isPreview()) connectPane(deck);
        const isEditing = settings.editMode && isPreview();
        if (interactive && config.toolbar && !isEditing) {
            toolbar = createToolbar(root, config.toolbar);
        }
        deck.on("ready", () => {
            restoreBackgroundClasses();
            fitTexts(deck);
            const fit = fitDiagrams(deck);
            // A PDF can have a page for each step.
            if (!printing) {
                stepThroughCode(root);
                keepTitles(deck);
                prepareAhead(deck, fit);
            }
            const steps = createNoteSteps(deck, config.noteSteps !== false);
            const shared = {
                store: createStore(config),
                slides: config.slides ?? [],
                live: config.live,
            };
            if (isReceiver()) {
                showInSpeakerView(deck, steps, shared);
                return;
            }
            const other = printing
                ? null
                : connectDeck(deck, steps, (to, data) =>
                      to === MEDIA
                          ? followMedia(deck, data)
                          : behaviors.deliver(to, data),
                  );
            behaviors.start(deck, {
                ...shared,
                addButton: (_id, button) => toolbar?.add(button) ?? null,
                send: (id, data) => other?.send(id, data),
            });
            if (!other) return;
            connectPhone(deck, config, other);
            deck.addKeyBinding(
                { keyCode: 83, key: "S", description: "Speaker view" },
                other.openSpeakerView,
            );
            toolbar?.add({
                icon: ICONS.overview,
                label: "Overview",
                key: "O",
                onClick: () => deck.toggleOverview(),
            });
            toolbar?.add({
                icon: ICONS.speaker,
                label: "Speaker view",
                key: "S",
                onClick: other.openSpeakerView,
            });
            // The frame in Obsidian cannot fill the screen.
            if (document.fullscreenEnabled) {
                toolbar?.add({
                    icon: ICONS.fullScreen,
                    label: "Full screen",
                    key: "F",
                    onClick: () => toggleFullScreen(deck),
                });
            }
            if (!isPreview()) stayAwake({ always: false });
            showProblems(deck, config.diagnostics);
        });
        await renderDiagrams(root, config.diagrams, settings);
    },

    destroy() {
        behaviors.stop();
        toolbar?.remove();
    },
};

/** The current slide there has the extensions that a speaker can use. */
function showInSpeakerView(deck, steps, shared) {
    const buttons = createButtons();
    if (isSpeakerFrame()) {
        behaviors.start(deck, {
            ...shared,
            speaker: true,
            addButton: (_id, button) => buttons.add(button),
            send: (to, data) => tell({ to, data }),
            fill: (isOn) => tell({ fill: { isOn } }),
        });
        shareMedia(deck, tell);
    }
    receive(deck, {
        steps,
        deliver: behaviors.deliver,
        press: buttons.press,
    });
}

/** A phone moves the slides, and points at them in both windows. */
function connectPhone(deck, config, other) {
    const role = isPreview() ? "preview" : "deck";
    const server = connectServer(config, role, ({ step, to, data }) => {
        if (step) move(deck, step);
        if (to) {
            behaviors.deliver(to, data);
            other.send(to, data);
        }
    });
    const report = () =>
        server.report({
            state: deck.getState(),
            number: deck.getSlidePastCount() + 1,
            total: deck.getTotalSlides(),
            laser: behaviors.has("laser"),
        });
    other.onChange(report);
    report();
}
