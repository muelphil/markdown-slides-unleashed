# Deck properties

They go to the top of a deck, or into the defaults file for all decks. A theme sets them below `options`.

## Look

| Property | Meaning |
| --- | --- |
| `theme` | Name of a [theme](/guide/themes), or a CSS file. `default` is the theme from the settings |
| `title`, `subtitle`, `author`, `date` | Shown by title templates. Without them, the title and subtitle are the `#` and text of the first slide. The Beamer themes also know `institute` and `shortTitle` |
| `width`, `height`, `margin`, `center` | Size of a slide in pixels, space around it, centered vertically |
| `primary`, `secondary` | [Colors](/guide/themes#colors), short for `vars.primary` and `vars.secondary` |
| `vars` | [Your values](/guide/values), and those of the theme. `symbols: false` hides the small arrows of Beamer |
| `css`, `remoteCSS` | More stylesheets |
| `highlightTheme` | Colors of code: `zenburn`, `monokai`, `vs2015`, `theme-colors` for those of the theme, or a file |
| `mermaid` | [Options for diagrams](/guide/diagrams) |
| `chartColors` | Colors of the series in charts |
| `transition`, `transitionSpeed`, `backgroundTransition` | [Motion](/guide/motion) |
| `transitions` | `false` turns [all transitions](/guide/motion#transitions) off |

## Content

| Property | Meaning |
| --- | --- |
| `footnotes`, `citations` | [Style and numbers](/guide/references#choose-a-style) |
| `extensions` | Options, or `false`: `extensions: { laser: { key: P }, captions: false }` |
| `dateFormat` | For [dates without a format of their own](/guide/values#dates) |
| `mathEngine` | `katex` or `mathjax` |
| `enableLinks` | Links to notes open them in Obsidian |
| `slideYaml` | [YAML blocks](/guide/slides#settings-of-a-slide) at the top of slides |
| `enableDrop` | `false` leaves the placement of slides to the theme |
| `splitAtHeadings` | `true` [starts slides](/guide/slides#sections-and-titles) at `##` and `###`, without `---` |
| `separator`, `verticalSeparator`, `notesSeparator` | Regular expressions |
| `scripts`, `remoteScripts` | JavaScript for the presentation |

## While presenting

| Property | Meaning |
| --- | --- |
| `timeForPresentation` | Time in the [speaker view](/guide/presenting#speaker-view), as `45m` or `1h30m` |
| `toolbar` | Corner with the buttons: `bottomleft`, `bottomright`, `topleft` or `topright`. `false` hides them |
| `noteSteps` | `false` ignores [`[click]` in notes](/guide/presenting#notes-in-steps) |
| `commentNotes` | `false` leaves out `%%comments%%`, which are [notes](/guide/slides#speaker-notes) otherwise |
| `noteClicks` | `true` takes a click for each note of a slide |
| `controls` | `false` hides the arrows |
| `pdfMaxPagesPerSlide` | Pages that a long slide may fill in a PDF. The default is 1, as on the screen |
| `pdfSeparateFragments` | `false` puts all steps of a slide on one page of a PDF, for a handout |
| `autoSlide`, `loop`, `rtl`, … | Passed on to [reveal.js](https://revealjs.com/config/) |
