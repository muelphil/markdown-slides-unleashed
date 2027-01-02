# What the engine does

Slides can be written with commands, such as `<!--columns-->`, and with [tags and annotations](../docs/reference/tags.md), such as `<grid>`. The compiler (`src/core`) resolves the commands. This page describes the engine (`src/markdown`), which does the rest. The tests in `test/syntax.unit.test.ts` say what each piece of syntax becomes.

## The steps of a deck

The compiler has already resolved commands: values, components, includes, footnotes and templates of themes. What follows gets its Markdown, with separators between slides, and options.

Code between fences is never changed. Neither is math, apart from what Markdown would break in it.

1. **Includes.** `![[Note]]`, `![[Note#Heading]]` and `![](note.md)` are replaced by the text of the note, between comments that name the file. A note that is not there stays as it is.
2. **Templates.** `<!-- slide template="[[Name]]" -->`, or `defaultTemplate` for slides that name none. `<% content %>` is the slide, other `<% name %>` come from `::: name` blocks of the slide, or from properties of the deck. `<%? name %>` is empty instead of staying visible. Templates can use templates. Attributes of the slide stay on the slide.
3. **Numbers and headings.** `<% slideNumber %>`, `slidesTotal`, `slideNumberH`, `V`, `C`, `T`, and `h1` to `h6`, the last heading of that level up to the slide. A higher heading clears the lower ones. Each slide also gets them as CSS variables, `--slide-number` and `--h1`. Formats are `c`, `c/t`, `h.v` and `h/v`.
4. **Hidden slides.** `skip="true"` leaves only a hidden, empty slide.
5. **Tags.** `<x/>` becomes `<x></x>`, because browsers ignore the slash.
6. **Background of the deck.** `bg` is set on each slide without one. `transparent` also makes the page transparent.
7. **Math.** Inside `$…$` and `$$…$$`, backslashes are doubled and `_`, `*` and `~` escaped, so that Markdown leaves formulas whole. `\$` is no delimiter. Lines of a block are joined.
8. **Emojis and icons.** `:smile:`, and `:fas_star:` for Font Awesome (`fas`, `far`, `fab` and others).
9. **Marks and comments.** `==text==`, and `%%text%%` is removed.
10. **Blocks.** `::: block` to `:::` is a `div` with the class `block`. Other names are for templates.
11. **Footnotes** that the compiler left, for templates of the vault. `[^1]` and `[^1]: text`, numbered on each slide, with a list at its end.
12. **Pictures, video, audio.** `![[a.jpg|300x100]]` and `![alt](a.jpg)`, with an annotation after it. Width and height become styles. `object-fit` is `cover` with a size, `contain` for SVG, and `scale-down` without a size, all behind `--se-fit`, so that a theme can change it. Video and audio have controls unless `controls="false"`. Excalidraw drawings use their exported picture. An export collects the files.
13. **Links between notes.** Only their text, or a link to Obsidian with `enableLinks`.
14. **Block ids** (` ^id` at the end of a line) are removed.
15. **Steps in lists.** Items with `+` and `1)` are fragments, numbered on each slide.
16. **Canvas of the slide.** With `enableDrop`, a grid of the size of the slide is around everything but the notes.
17. **Grids.** See below.
18. **Annotations.** `<!-- element … -->` and `<!-- slide … -->` become the form of reveal.js, `<!-- .element: … -->`. The one for the slide is first.
19. **Charts.** A `chart` block in YAML becomes a canvas with the configuration for Chart.js. While something is missing, it stays code.

### Annotations

`name="value"` or `name='value'`. A name without a value is `true`. Classes and styles are merged, everything else is passed on.

| Name | Result |
| --- | --- |
| `bg` | `background-color`, and `has-light-background` or `has-dark-background` if the color is known. On slides `data-background-color` or `data-background-image` |
| `pad`, `border` | `padding`, `border`, both with `box-sizing: border-box` |
| `opacity`, `color`, `filter` | Styles of the same name |
| `rotate` | `transform: rotate(…deg)` |
| `animate` | Classes |
| `frag` | Class `fragment` and `data-fragment-index` |
| `align` | `align-self` |
| `drag`, `drop`, `flow`, `align`, `justify-content` | A place, see grids |

### Grids

`<grid drag="width height" drop="x y">` is a box at a place. Numbers are percent of the slide, or `px`. Negative numbers count from the far edge. `drop` can be a name: `center`, `top`, `bottom`, `left`, `right` and the corners. Without `drag` a box is half as wide as the slide and as high. `absolute="true"` calculates with pixels. Grids can be in grids.

`flow="row"` puts the content side by side, `col` below each other. `align` is one of the nine places, `stretch`, or `block` to spread the content. `justify-content` replaces the distribution. In a deck with `center: false`, content starts at the left.

## Around the steps

- **Options** are the defaults, the settings, and then the properties of the deck. Text that looks like a number is one where reveal.js needs it. Only known options reach reveal.js.
- **Page.** The slides are put into a page with the theme, stylesheets, scripts, and only the libraries that the slides use. There is a second, smaller page for decks inside notes.
- **Stylesheets** are looked up next to the deck (`./`), in the assets folder, in the vault, in the plugin, and on the web. `.css` may be missing, and the folder may be written twice.
- **Export.** The page with the libraries and all files it uses, in a folder. A folder that is no export is never deleted.
- **Server.** Serves pages, files of the vault and of the plugin, and reloads browsers.
- **Preview.** A pane that follows the note and the cursor.
- **Finding files.** As Obsidian does: the same path, then next to the deck, then the closest name.
- **Blocks with the language `slide`** in notes show a deck.
- **Browser.** Callouts from `> [!type] Title`, with an icon and a color by type. Code arrives encoded, so that Markdown cannot change it. Classes and styles of an annotation are added to those of the element. MathJax with the packages of the deck. Styles for animations, splits, stretched grids, arrow lists and tables.
