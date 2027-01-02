---
description: One sentence or number that fills the slide. The slot “source” goes below
slots:
  - source
---
<!--slide class="mr-statement" bg="{{ vars.colors.cover }}" overlay=none-->
<div class="mr-content">

{{ slots.content | hide('h2') | default('<p class="se-empty">No statement yet</p>') }}

<!--if slots.source-->
<div class="mr-source">

{{ slots.source }}

</div>
<!--ifend-->
</div>
