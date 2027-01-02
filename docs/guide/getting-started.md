# Getting started

Markdown Slides Unleashed turns a Markdown note into a presentation. It runs in Obsidian on the desktop, and on the [command line](/reference/cli) without Obsidian.

## Install

In Obsidian it is a [plugin](https://github.com/muelphil/markdown-slides-unleashed) called **Slides Unleashed**. It is not in the plugin directory yet. Until then, use one of these ways:

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat):** install the plugin BRAT from the directory. Run *BRAT: Add a beta plugin* from the command palette and enter `muelphil/markdown-slides-unleashed`.

**By hand:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/muelphil/markdown-slides-unleashed/releases/latest) into `.obsidian/plugins/slides-unleashed` in your vault.

Then turn on **Slides Unleashed** in **Settings → Community plugins**.

## Your first deck

Run the command **New presentation**, or right-click a folder and choose it there. It creates a note with a few slides and shows them. Any other note works, too: three dashes on a line of their own start the next slide.

```slides
---
theme: meridian
author: John Doe
---
# Field report

What the dry spring changed

---

### What we did

- Sampled 51 plots
- Compared the yields

---

### What comes next

Repeat it in **June**.
```

For a note that is already there, run the command **Show slides**, click the slides icon on the left, or choose it in the menu of the note. The preview follows your note while you write.

The first slide shows the title, the text below it as a subtitle, and the author from the properties at the top. `title` and `subtitle` can be properties, too.

## While you write

- Type `<` to get suggestions for commands, components, templates and their arguments. Templates and components come with pictures in your theme, and arguments with a value to change.
- Hold <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> and click a command to open the template, component or note behind it.
- Values such as `{{ calendar.date }}` show their result, except where the cursor is.

## Change the look

Run the command **Choose theme**. It shows [all themes](/guide/themes) with pictures.

To use the template of your company or university, you need it as a theme, which is a folder in your vault:

- **Somebody has made one:** [install it](/guide/themes#install-a-theme).
- **You have a PowerPoint file:** an AI agent such as Claude Code, Codex or Copilot can [make a theme from it](/extend/themes#from-a-powerpoint-file).
- **You have neither:** [make your own](/extend/themes).

## Present

Click **Present in browser** above the preview, or **Open speaker view** to have your notes on a second screen. [Presenting](/guide/presenting)

## Next

- [Slides](/guide/slides): titles, templates, notes
- [Layout](/guide/layout): columns, quadrants, free placement
- [Themes](/guide/themes): change how it looks
- [Export and share](/guide/sharing): as a PDF or a website
- [Skills for AI agents](/extend/skills): let an agent write a deck from your notes
