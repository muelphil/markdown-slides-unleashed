---
description: Table of contents
example: <!--toc-->
props:
  depth:
    default: 2
    description: Deepest heading level
  from:
    default: 2
    description: First heading level
  current:
    default: false
    description: Only entries of the active section
    values:
      - "true"
      - "false"
  class: ""
  style:
    description: CSS for the outer element
---
<nav class="se-toc{{ (outline | where('level', props.from) | length) > 8 ? ' se-toc-long' : '' }}{{ props.depth > props.from and (outline | where('level', props.from + 1) | length) > 0 ? ' se-toc-deep' : '' }} {{ props.class }}" style="{{ props.style }}">
<!--for item in outline-->
<!--if item.level >= props.from and item.level <= props.depth and (not props.current or item.parent.id == headings.h2.current.id)-->
<a class="se-toc-item se-toc-{{ item.parent.level >= props.from ? item.level : props.from }}" href="{{ item.href }}"><span class="se-toc-index">{{ item.level == props.from ? item.index : item.number }}</span> <span class="se-toc-title">{{ item.title }}</span></a>
<!--ifend-->
<!--forend-->
<!--if not props.current and (outline | where('level', props.from) | length) + (props.depth > props.from ? (outline | where('level', props.from + 1) | length) : 0) + (props.depth > props.from + 1 ? (outline | where('level', props.depth) | length) : 0) == 0-->
<p class="se-empty">{{ props.from == 2 ? 'No sections yet' : 'No headings yet' }}</p>
<!--ifend-->
</nav>
