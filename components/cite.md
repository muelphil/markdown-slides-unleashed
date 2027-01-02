---
description: Citation of a paper note
aliases: citation
positional: source
inline: true
props:
  source:
    description: Link to a note, or its key
    example: "[["
  locator:
    description: Page or section
    example: p. 3
  style:
    description: Only here, instead of the deck's own style
    values: [text, number, footnote, both]
# `paper`, `style`, `number` and `footnote` are supplied by the engine.
inject:
  page: "props.locator ? ', ' ~ props.locator : ''"
---
<a class="se-cite{{ paper.found ? '' : ' se-cite-missing' }}" <!--if paper.url-->href="{{ paper.url }}" target="_blank" <!--ifend-->title="{{ paper.title | attribute }}"><!--if number-->&#91;{{ number }}{{ page }}&#93;<!--elseif style != 'footnote'-->{{ paper.label | default('No paper chosen') }}{{ paper.year ? ' (' ~ paper.year ~ ')' : '' }}{{ page }}<!--ifend--><!--if footnote--><sup class="se-ref">{{ footnote }}</sup><!--ifend--></a>
