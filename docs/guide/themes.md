# Themes

A theme decides how slides look: colors, fonts, templates, and what is on every slide.

[[themes]]

## Choose a theme

Run the command **Choose theme**, or click the palette above the slides. It shows all themes with pictures, and changes the open note at once. You can also write the name yourself:

```yaml
theme: chalkboard
```

- **All decks**: choose a **Default slide theme** in **Settings → Themes**.
- **One slide**: `<!--slide theme=paper-dark-->`

All of them have the same templates, so a deck works with every one.

## Colors

Each theme calculates its colors from two, `primary` and `secondary`. A deck can set its own, and headings, links, cards, charts and diagrams follow:

```slides
---
theme: snippet
primary: "#8a1c4a"
secondary: "#e0a030"
---

### In other colors

<!--columns-->

- Links such as [this one](https://obsidian.md)
- ==Marked== words
- `code`

<!--slot right class=card-->

#### A card

is a light shade of it.

<!--columns-end-->
```

`<!--slide primary=teal-->` changes one slide, and `vars: { colors: { background: "#fffdf8" } }` a single shade. A theme from **Choose theme** brings its own two colors, unless you turn off **Reset colors when changing theme**. [All colors](/extend/themes#colors)

## Install a theme

**From GitHub:** run the command **Install theme from GitHub** and paste the address of the theme's folder, such as `https://github.com/someone/slide-themes/tree/main/ink`. Themes of the same repository that it extends come with it, and the address of a repository installs all its themes. Run the command again to update a theme.

**From a folder:** copy the folder that contains `theme.yaml` into your themes folder, which you choose in **Settings → Themes**. Clone private repositories there.

Then run **Choose theme**.

To share your own theme, give others its folder. For [websites that GitHub builds](/guide/github#use-a-theme-from-github), a deck can also name a theme by its address.

::: tip
A theme can run scripts in your presentation, so only use those from people you trust.
:::

## Make your own

Most themes extend a built-in one and change its colors, fonts and logo. You can write them yourself, or let an AI agent do it from a description or a PowerPoint file. [Make a theme](/extend/themes)
