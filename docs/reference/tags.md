# Tags and annotations

Apart from [commands](/reference/commands), slides understand these forms. Both can be in one deck. Commands are the better choice for new slides: other apps hide them, but show tags as text or drop them.

| Form | Same as |
| --- | --- |
| `<grid drag="60 55" drop="5 10">` … `</grid>` | `<!--grid drag="60 55" drop="5 10"-->` … `<!--grid-end-->` |
| `<split even>` … `</split>` | `<!--split even=true-->` … `<!--split-end-->` |
| `::: block` … `:::` | `<!--block-->` … `<!--block-end-->` |
| `<!-- slide bg="#123" -->` | `<!--slide bg="#123"-->` |
| `<!-- element class="x" -->` | `<!--style class="x"-->` |
| `<!-- slide template="[[Note]]" -->` | `<!--slide template=name-->`, with templates in the [theme](/extend/themes) |
| `<% content %>`, `<% name %>`, `<%? name %>` in such a note | `{{ slots.content }}`, `{{ props.name }}` |

`<%? name %>` leaves nothing when there is no value.
