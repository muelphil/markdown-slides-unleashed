---
description: Place content freely on the slide
slots:
  - default
props:
  drag:
    description: Width and height in %
    example: 60 40
  drop:
    description: Left and top in %, or a named position
    example: 20 30
  flow:
    values:
      - col
      - row
  align:
    values:
      - left
      - right
      - center
      - justify
      - block
      - top
      - bottom
      - topleft
      - topright
      - bottomleft
      - bottomright
      - stretch
  pad:
    description: Inner spacing
    example: 20px
  bg:
    description: Background color
    example: "#eeeeee"
  color:
    description: Text color
    example: gray
  border:
    description: CSS border
    example: 2px solid gray
  class:
    description: CSS classes
  style:
    description: CSS for the outer element
---
<grid data-se-grid="" {{ attributes }}>

{{ slots.default | default(props.bg or props.border or props.class or props.style ? '' : '<p class="se-empty">No content yet</p>') }}

</grid>
