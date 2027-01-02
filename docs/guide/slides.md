# Slides

A deck is a note. `---` with an empty line before it starts the next slide, and `--` puts a slide below the one before.

## Commands

Everything that is not Markdown is a command in an HTML comment. Other apps hide those, so your note stays readable:

```markdown
<!--slide template=statement-->
<!--columns widths="3fr 2fr"-->
```

Arguments are plain words (`class=card`), text in quotes (`gap="2em"`), or expressions in braces (`depth={vars.depth}`). A command that contains something ends with its name and `-end`, for example `<!--columns-end-->`. [All commands](/reference/commands)

## Settings of a slide

`<!--slide …-->` at the top of a slide applies to this slide only:

```slides
### Default

A slide without settings.

---
<!--slide template=statement-->

One sentence can **fill a slide**.

---
<!--slide theme=meridian-dark font-size=48-->

### Dark, with larger text

`<!--slide theme=meridian-dark font-size=48-->`
```

| Argument | Effect |
| --- | --- |
| `template=name` | Arrange the slide with a template of the theme |
| `theme=name` | Another theme for this slide |
| `overlay=none` | Without header and footer |
| `class="…"` | CSS classes for the slide |
| `bg="…"` | Background color or image, see [Motion and backgrounds](/guide/motion) |
| `font-size=32` | Size of the text |
| `skip=true` | Leave the slide out |
| `clear=h2` | The slide belongs to no section |
| `toc=false` | Tables of contents leave out its headings |
| anything else | A [value](/guide/values) for this slide, as `{{ vars.name }}` |

With `slideYaml: true` in the deck, a slide can start with a YAML block instead:

````slides
---
slideYaml: true
---
```yaml
template: statement
bg: "#cfe6e6"
```

The same settings, as **YAML**.
````

## Sections and titles

Headings give a deck its structure. In the built-in themes, `#` is the title of the deck, `##` starts a section and `###` is the title of a slide. Text below the `#` of the first slide is the subtitle, unless the properties have one. A `##` only shows on slides with `template=section`, so it can stand above a `###`.

A slide **without a heading** continues the one before. Its title is repeated with a number:

```slides
### Results

The first half of the results.

---

The second half. The title is repeated, with “(2)”.

---
<!--slide clear=h3-->

`<!--slide clear=h3-->` starts over, without a title.
```

To show a note without any `---`, turn on **Settings → Authoring → Split at headings**, or write `splitAtHeadings: true` in its properties. Each `##` then gets a `section` slide that lists its topics, and each `###` after it the next slide. `<!--slide …-->` above a heading goes with it, so `<!--slide template=default-->` or `agenda=false` changes such a slide.

When a slide has more than fits, it scrolls, and its title stays at the top.

## Table of contents and dividers

Templates can use all headings of the deck:

```slides
<!--slide template=toc-->

---
<!--slide template=section agenda=true-->

## Methods

---

### Sampling

Text

---

### Analysis

Text

---
<!--slide template=section-->

## Results
```

## Speaker notes

What is between `%%` on lines of its own, or after `note:`, is for you. Press <kbd>S</kbd> while presenting to see it in the [speaker view](/guide/presenting#speaker-view).

```markdown
### Growth

%%Start with the map.%%

12% in the North

note:
Mention the dry spring.
```

A slide can have several notes. Exports contain them as well. To use `%%` only for comments, turn off **Settings → Preview → Comments as speaker notes**.

## Properties of a deck

The properties at the top of the note apply to all slides:

```yaml
---
theme: meridian
title: Field report
author: John Doe
transition: fade
---
```

The same properties in the **defaults file** apply to all your decks. The command **Open defaults file** opens or creates it. A theme overrides them, and a deck overrides both. [All properties](/reference/properties)
