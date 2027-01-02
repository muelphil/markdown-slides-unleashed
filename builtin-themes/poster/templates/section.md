---
description: Divider before a section. Its H2 is the title
props:
  kicker: ""
  agenda: false
---
<!--slide class="mr-section{{ not props.agenda ? '' : (headings.h2.current.children | unique('title') | length) > 10 ? ' po-longer' : (headings.h2.current.children | unique('title') | length) > 6 ? ' po-long' : '' }}" background-gradient="radial-gradient(85% 130% at 100% 100%, {{ vars.colors.sectionGlow }}, {{ vars.colors.section }} 75%)" overlay="{{ vars.titleFrame ? 'frame' : 'none' }}"-->
<div class="mr-section-text">
<div class="mr-kicker">{{ props.kicker | default(headings.h2.current ? headings.h2.current.index ~ ' / ' ~ headings.h2.items.length : '') }}</div>

{{ slots.content | default('<p class="se-empty">No section title yet</p>') }}

<!--if props.agenda-->
<div class="mr-agenda">
<ul>
<!--for item in headings.h2.current.children | unique('title')-->
<!--if loop.index == ((loop.length / 2) | round) + 1-->
</ul>
<ul>
<!--ifend-->
<li><a href="{{ item.href }}">{{ item.title }}</a></li>
<!--forend-->
</ul>
</div>
<!--ifend-->
</div>
