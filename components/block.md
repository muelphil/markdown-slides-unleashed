---
description: Group content, for example to give it a class
slots:
  - default
props:
  class: ""
  style: ""
---
<div class="block {{ props.class }}" style="{{ props.style }}">

{{ slots.default | default(props.class or props.style ? '' : '<p class="se-empty">No content yet</p>') }}

</div>
