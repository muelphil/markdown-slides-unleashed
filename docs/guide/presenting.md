# Presenting

## The preview

| Button | Effect |
| --- | --- |
| Present in browser | The slides, for the projector |
| Open speaker view | Notes, timer and the next slide |
| Show grid | Lines at every 10%, for [free placement](/guide/layout#free-placement) |
| Draw a box on the slide | [Place something](/guide/layout#drawing-a-box) with the mouse |
| Reload slides | Load everything again |

The preview shows the slide with your cursor, also when you edit a note that the deck includes. It stays on its deck while you open other notes. **Show slides of the open note** changes the deck. The first two are commands, too, which can have a hotkey.

## Keys

| Key | Effect |
| --- | --- |
| <kbd>S</kbd> | Speaker view |
| <kbd>O</kbd> | Overview of all slides |
| <kbd>F</kbd> | Full screen |
| <kbd>M</kbd> | [Slide menu](#slide-menu) |
| <kbd>W</kbd> | [Whiteboard](#whiteboard) |
| <kbd>D</kbd> | Draw on the slide |
| <kbd>Q</kbd> | Laser pointer |
| <kbd>B</kbd> or <kbd>.</kbd> | Black screen |
| <kbd>?</kbd> | All other keys |

Most of them are also buttons, behind an icon in the corner. It appears when you move the mouse, and opens when you come near or tap on the slide. **Settings → Preview → Buttons in presentations** chooses the corner, or hides them. The screen stays on in full screen and while the speaker view is open.

## Speaker view

It has the current and the next slide, your [notes](/guide/slides#speaker-notes), a clock and a timer. The button in the preview opens the slides and the speaker view as two windows in your browser. Move the slides to the projector. The windows follow each other, no matter where you press a key.

The slide menu, the laser pointer, the overview and the [whiteboard](#whiteboard) also work here. The audience sees the laser, your drawings and the slide you choose, but not the menu. A video that you start here plays for the audience, and the sound only comes from there. Browsers allow sound only after a click or a key in the window with the slides.

`timeForPresentation: 45m` in the deck shows the time you have, and warns you before it is over.

### Notes in steps

`[click]` divides the notes of a slide:

```markdown
note:
First thing [click] second thing [click] third thing
```

The current part is highlighted, and each click goes to the next one, together with what [appears on the slide](/guide/motion#step-by-step). Without the speaker view, the notes take no clicks. **Settings → Preview → A click for each note** does the same for [several notes](/guide/slides#speaker-notes) on a slide, without `[click]`.

## Laser pointer

Press <kbd>Q</kbd> and move the mouse, in the presentation or in the speaker view. Size, color and key are in **Settings → Extensions → Laser pointer**.

## Slide menu

<kbd>M</kbd> opens a list of all slides. Type a part of a heading or the number of a slide, and press <kbd>Enter</kbd>.

## Whiteboard

<kbd>W</kbd> opens a blank page, and <kbd>D</kbd> draws on the slide itself. There are a pen, a marker, an eraser and several colors. Hold <kbd>Shift</kbd> for a straight line, and press <kbd>Ctrl</kbd>+<kbd>Z</kbd> to undo.

In the speaker view, the slide fills the window while you draw, and the audience sees every line at once.

Drawings belong to their slide and are still there the next time. They are saved next to the deck, as `Talk.slides.json`, and are part of exports and PDFs.

The background, the pattern, and whether drawings are kept are in **Settings → Extensions → Whiteboard**.

## Phone as a remote

Your phone can show the slides, move them and point at them. Phone and computer have to be in the same network.

1. Choose **Use your phone as a remote** in the speaker view, or run **Connect phone as remote** in Obsidian.
2. Scan the code. It works once, for ten minutes.
3. Go on with the buttons, and touch the slide to point at something. Turn the phone sideways for a larger slide.

**Point by moving the phone** uses its motion sensors instead. Browsers only share them over a secure connection, which your computer signs itself, so the phone shows a warning the first time. Continue anyway.

If the page does not open, allow Obsidian in the firewall. Networks of universities and hotels often keep devices apart. In that case, connect the computer to the hotspot of your phone.

The phone can only load what the slides show, and no other file of your vault. **Settings → Extensions → Phone remote** turns it off.
