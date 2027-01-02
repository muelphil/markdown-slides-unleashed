# Settings

| Tab | Setting | Effect |
| --- | --- | --- |
| **Authoring** | Show results while writing | Values and citations show their result, except at the cursor |
| | Color commands by kind | Gray when off |
| | Liquid tags | Understand `{% … %}` |
| | Date format | For dates [without a format of their own](/guide/values#dates) |
| | Suggestions while writing | Commands, templates and components after `<`, values after `{{` |
| | Pictures in suggestions | Templates and components with a picture of each, in the theme of the note. Obsidian makes them once and keeps them |
| | Components folder | [Your components](/extend/components), for all themes |
| | Papers folder | Where citations are looked up. Empty means everywhere |
| | Footnotes and citations | [Style and numbers](/guide/references#choose-a-style) for decks that set nothing |
| | Defaults file | Note or YAML file with [properties](/reference/properties) for all decks |
| | Split at headings | `##` and `###` [start slides](/guide/slides#sections-and-titles), without `---` |
| | Slide separators | Regular expressions |
| **Themes** | Themes folder | [Your themes](/guide/themes#install-a-theme) |
| | Default slide theme, highlight theme | For decks that name none, or `theme: default`. Meridian in new installations |
| | Assets directory | `css/` and `js/` for decks without a theme folder |
| | Slides | Transitions on or off, their style, centering, math engine |
| **Diagrams** | Renderer | Pele or Mermaid |
| **Extensions** | Whiteboard, Laser pointer, More extensions | Turn the [built-in extensions](/extend/extensions#built-in) on and off, and change their options |
| | Your scripts | [Your extensions](/extend/extensions#write-one) |
| | Page scripts, Remote page scripts | JavaScript to load in every deck |
| **Preview** | Slide preview mode | Tab, split or sidebar |
| | Buttons in presentations | The corner with the buttons, or none. An icon appears when the mouse moves, and opens when it is near |
| | Clicks in speaker notes | [`[click]`](/guide/presenting#notes-in-steps) takes a click while the speaker view is open |
| | Comments as speaker notes | `%%Text%%` on its own lines is a [note](/guide/slides#speaker-notes) |
| | A click for each note | Several notes on a slide are highlighted one after the other |
| | Auto reload | Follow changes |
| | Server | Port and [host](/guide/sharing#other-devices) |
| **Export** | Export directory | Folder in the vault |
| | Backup | Save the settings to a file, and load them |

The tabs **Themes** and **Diagrams** also list the values that the default theme and the defaults file set, with the file they come from.
