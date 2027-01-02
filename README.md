# <picture><source media="(prefers-color-scheme: dark)" srcset="docs/public/logo-dark.svg"><img src="docs/public/logo.svg" alt="" height="32"></picture> Markdown Slides Unleashed

Write presentations in Markdown and see them next to your note in [Obsidian](https://obsidian.md).

[**Documentation**](https://muelphil.github.io/markdown-slides-unleashed/) · [**Example deck**](https://muelphil.github.io/markdown-slides-unleashed/example) · [Themes](https://muelphil.github.io/markdown-slides-unleashed/guide/themes) · [Changelog](CHANGELOG.md)

![Slides from the example deck](imgs/slides.png)

- **Your notes on slides**: callouts, embeds, math, code, tables, charts and Mermaid diagrams
- **Layouts without HTML**: columns, quadrants, and boxes that you draw on the slide
- **Values and logic**: the date, the current section, your own data, loops and conditions
- **Citations and footnotes** from the paper notes in your vault
- **Tools for presenting**: speaker view, whiteboard, slide menu, laser pointer, your phone as a remote, and [extensions](https://muelphil.github.io/markdown-slides-unleashed/extend/extensions) of your own
- **[Themes](https://muelphil.github.io/markdown-slides-unleashed/guide/themes)** from plain to chalkboard to LaTeX Beamer, [your company's from a PowerPoint file](https://muelphil.github.io/markdown-slides-unleashed/extend/themes#from-a-powerpoint-file), and components of your own
- **Export** to a folder that works offline, or to PDF
- **Command line** to present, check and build decks without Obsidian
- **[Skills for AI agents](https://muelphil.github.io/markdown-slides-unleashed/extend/skills)**: [write a deck](skills/create-slides/SKILL.md), [make a theme](skills/create-theme/SKILL.md), or [make one from a PowerPoint file](skills/pptx-to-theme/SKILL.md)

## Install

In Obsidian, the plugin is called **Slides Unleashed**. It runs on the desktop. Until you find it under **Settings → Community plugins → Browse**, use one of these ways:

- **With [BRAT](https://github.com/TfTHacker/obsidian42-brat)**: run *BRAT: Add a beta plugin* and enter `muelphil/markdown-slides-unleashed`.
- **By hand**: put `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/muelphil/markdown-slides-unleashed/releases/latest) into `.obsidian/plugins/slides-unleashed` in your vault, and turn the plugin on.

## A first deck

```markdown
---
theme: meridian
title: Field report
author: John Doe
---

---

### Yields rose in the North

<!--columns widths="3fr 2fr"-->
<!--slot left-->
- Sampled 51 plots
- Compared two years
<!--slot right class=card-->
**+12%** growth
<!--slotend-->
<!--columns-end-->
```

Run the command **Show slides**. The [example deck](examples/Feature%20Tour/Feature%20Tour.md) shows everything else.

## What the plugin accesses

- **A local web server.** The preview runs on `http://localhost:3000`, which only your computer can reach. It can read the files in your vault. You can change the port and the host in the settings.
- **Your local network**, only while you use your phone as a remote. A second server then shows the slides, and no other file of your vault, to the one phone that scanned the code.
- **The internet**, only if you or a deck ask for it:
  - The command **Install theme from GitHub** downloads the theme from `github.com`.
  - `mathEngine: mathjax` loads fonts from `cdn.jsdelivr.net`. The default, KaTeX, does not.
  - The reveal.js themes `beige`, `blood`, `league`, `moon`, `night`, `simple`, `sky` and `solarized` load fonts from Google. The built-in themes do not.
  - Images, videos, websites, styles and scripts that a deck names by their address.
- **Files outside of the vault**, only images, videos and sounds that a deck names with a `file://` address, and the folder you export to.
- **Your own scripts.** Extensions in your extensions folder run with full access, like a plugin. They are off until you turn them on.

There is no telemetry, no account, and nothing to pay. The plugin does not update itself.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report problems in the [issues](https://github.com/muelphil/markdown-slides-unleashed/issues).

## Credits

Presentations run on [reveal.js](https://revealjs.com), with icons of [Lucide](https://lucide.dev/license). [MIT license](LICENSE).
