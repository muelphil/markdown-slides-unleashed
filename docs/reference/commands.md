# Commands

Commands are written `<!--name argument=value-->`, or `{% name argument=value %}` with [Liquid tags](/guide/values#liquid-tags).

| Command | Effect |
| --- | --- |
| `<!--slide template=toc-->` | [Settings of the slide](/guide/slides#settings-of-a-slide) |
| `<!--set site=North-->` | Values from this slide on |
| `<!--style class="muted" color=red-->` | Classes, CSS and attributes for the element above |
| `<!--mermaid fontSize="26px"-->` | Options for the diagrams on this slide |
| `<!--if x-->` … `<!--elseif y-->` … `<!--else-->` … `<!--ifend-->` | Condition |
| `<!--for item in list-->` … `<!--else-->` … `<!--forend-->` | Loop. `else` is for an empty list |
| `<!--cite [[Paper]]-->`, `[@key, p. 3]` | [Citation](/guide/references) |
| `[^1]`, `^[Text]` | [Footnote](/guide/references#footnotes) |
| `<!--name-->` … `<!--slot left-->` … `<!--slotend-->` … `<!--name-end-->` | [Component](/reference/components) |

## Arguments

| Written as | Is |
| --- | --- |
| `class=card` | A word |
| `gap="2em"` | Text. It may contain `{{ values }}` |
| `depth=3`, `even=true` | A number, yes or no |
| `depth={vars.depth}` | An expression |
| `[[Paper]]` | A link to a note |

## In Obsidian

| Command | Effect |
| --- | --- |
| Show slides | Show the slides of the open note. If they are there already, load everything again |
| New presentation | A note with a few slides. Also in the menu of a folder |
| Present in browser, Open speaker view | [Present](/guide/presenting) the open note, or the slides in the preview when the note is no deck |
| Print or save as PDF | Pages for a PDF |
| Export as HTML | A folder that works offline |
| Choose theme | [All themes](/guide/themes) with pictures, for the open note |
| Install theme from GitHub | From the [address of its folder](/guide/themes#install-a-theme) |
| Open defaults file | The [properties for all decks](/guide/slides). It offers to create the file |
| Connect phone as remote | A code that turns your phone into a [remote](/guide/presenting#phone-as-a-remote) |
| Open documentation | Opens this website |
| Start slide preview server, Stop slide preview server | For **Start automatically** turned off |

When you search for “slides”, **Show slides** comes first. Without a search, Obsidian starts with the commands you used last. To keep one at the top, pin it in **Settings → Command palette**.
