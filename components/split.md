---
description: Distribute paragraphs over columns
slots:
  - default
props:
  even:
    values:
      - "true"
    example: "true"
  left:
    description: Share of the left column
    example: 2
  right:
    description: Share of the right column
    example: 1
  gap:
    description: Space between columns in em
    example: 1
  style:
    description: CSS for the outer element
---
<split {{ attributes }}>

{{ slots.default | default('<p class="se-empty">No content yet</p>') }}

</split>
