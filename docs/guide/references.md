# Citations and footnotes

## Citations

A paper is a note in your vault. Its properties `title`, `authors`, `year` and `citekey` are used where they exist:

```slides
### Related work

- <!--cite vaswani2017--> introduce the Transformer
- With a page: <!--cite vaswani2017 locator="p. 3"-->
- As a footnote <!--cite devlin2019 style=footnote-->
- In short: [@vaswani2017, p. 3; @devlin2019]

---

### References

<!--references-->
```

`<!--cite [[Paper]]-->` links to a note by its name. `[@key]` is a shorter way to write the same, for notes with a `citekey`. Type `[@` to get suggestions.

`<!--references-->` lists all papers that the deck cites, on any slide. To look for papers in one folder only, choose it in **Settings → Authoring → Papers folder**.

## Footnotes

```slides
### Footnotes

They work like in Obsidian[^soil], or inline^[Written *inside the sentence*.].

[^soil]: All sites have the same soil.
```

The text can be on any slide, or after the last `---`. Footnotes and citations have their own numbers.

## Choose a style

```yaml
footnotes:
  numbering: slide    # or deck, to count through all slides
  footer: true        # false leaves the bottom of the slides empty
citations:
  style: text         # Doe (2024)
                      # number: [1]
                      # footnote: a footnote about the paper
                      # both: Doe (2024) and a footnote
  authors: all        # in lists. short: Doe et al. (2024). Title
```

This goes into a deck, a theme or the defaults file. **Settings → Authoring** sets it for decks that say nothing.

| Command | Shows |
| --- | --- |
| `<!--references authors=short slides=true columns=2-->` | Cited papers, with links to the slides |
| `<!--footnotes all=true-->` | All footnotes of the deck |
| `<!--footnotes-->` | Footnotes of this slide, for templates |
