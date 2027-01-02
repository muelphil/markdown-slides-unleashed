import { createButtons } from "../runtime/receiver.js";

test("buttons of the same extension each do their own", () => {
    const shown: { id: number; label: string }[] = [];
    const parent = {
        postMessage: ({
            slidesUnleashedFrame,
        }: {
            slidesUnleashedFrame: { button: { id: number; label: string } };
        }) => shown.push(slidesUnleashedFrame.button),
    };
    Object.assign(globalThis, { window: { parent } });
    const pressed: string[] = [];
    const buttons = createButtons();
    for (const label of ["Draw on the slide", "Whiteboard"]) {
        buttons.add({ label, onClick: () => pressed.push(label) });
    }
    for (const { id } of shown) buttons.press(id);
    expect(shown.every(({ id }) => id)).toBe(true);
    expect(pressed).toEqual(["Draw on the slide", "Whiteboard"]);
});
