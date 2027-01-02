---
description: First slide with title, subtitle, author, institute and date
---
<!--slide class="bm-title{{ (slots.content | body) ? ' mr-title-more' : '' }}"-->
<div class="bm-title-page">
<div class="bm-title-box">
<div class="mr-h1" role="heading" aria-level="1">{{ headings.h1.current.title | default(deck.title) | default(slide.title) | default(slots.content ? '' : '<span class="se-empty">No title yet</span>') }}</div>
<div class="bm-subtitle">{{ deck.subtitle | default('') }}</div>
</div>
<div class="bm-author">{{ deck.author | default('') }}</div>
<div class="bm-institute">{{ deck.institute | default('') }}</div>
<div class="bm-title-date">{{ deck.date | default('') }}</div>
<div class="mr-title-extra">

{{ slots.content }}

</div>
</div>
