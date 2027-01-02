# Motion and backgrounds

## Step by step

Use `+` instead of `-` in a list, or `)` instead of `.` in a numbered one, and each click shows the next item. Any other element waits with `<!--style class="fragment"-->`:

```slides
### Step by step

+ First
+ Second

Any element can wait.
<!--style class="fragment"-->

Some change instead of appearing.
<!--style class="fragment semi-fade-out"-->
```

`data-fragment-index=1` sets the order. reveal.js lists [all kinds of fragments](https://revealjs.com/fragments/).

## Transitions

```slides
<!--slide transition=fade-->

### Fade

---
<!--slide transition=convex-->

### Convex

---
<!--slide transition="zoom-in fade-out" transition-speed=slow-->

### Zoom in, fade out
```

In most themes, slides change at once. The names are `none`, `fade`, `slide`, `convex`, `concave` and `zoom`. Set one for all slides with `transition: fade` in the deck. Backgrounds change in the same moment or fade, and `backgroundTransition` sets another transition for them.

`transitions: false` turns all of them off, and **Settings → Themes → Slide transitions** does it for every deck.

## Auto-animate

With `auto-animate=true` on two slides in a row, what they share moves to its new place:

```slides
<!--slide auto-animate=true-->

### Before

<!--grid drag="16 24" drop="8 45" bg="#0b6e75" align="center" style="color: white" data-id="box"-->
A
<!--grid-end-->

---
<!--slide auto-animate=true-->

### After

<!--grid drag="34 40" drop="58 40" bg="#e8963a" align="center" data-id="box"-->
A
<!--grid-end-->
```

Elements with the same `data-id` belong together. Text and images are matched on their own.

## Animated boxes

`animate` on a `grid` plays when its slide appears:

```slides
### Animated boxes

<!--grid drag="38 34" drop="7 38" bg="#0b6e75" align="center" animate="fadeIn slower" style="color: white"-->
`fadeIn slower`
<!--grid-end-->

<!--grid drag="38 34" drop="-7 38" bg="#0b6e75" align="center" animate="slideUpIn" style="color: white"-->
`slideUpIn`
<!--grid-end-->
```

The names are `fadeIn`, `slideRightIn`, `slideLeftIn`, `slideUpIn`, `slideDownIn`, `scaleUp` and `scaleDown`. Each has a counterpart that leaves: `fadeOut`, `slideRightOut`, `scaleUpOut` and so on. Add `slower` or `faster` for the speed. With `frag=1` next to it, the animation [waits for a click](#step-by-step).

## Backgrounds

```slides
<!--slide template=statement bg="#cfe6e6"-->

A color

---
<!--slide template=statement bg="[[ridge.jpg]]" overlay=none-->

A picture

---
<!--slide class="has-light-background" template=statement background-gradient="linear-gradient(120deg, #fbe3c4, #cfe6e6)"-->

A gradient
```

| Argument | Effect |
| --- | --- |
| `bg` | Color, `[[image]]` or address |
| `background-gradient` | CSS gradient |
| `background-size`, `background-position`, `background-repeat` | As in CSS |
| `background-opacity=0.5` | Fade the background |
| `background-video="[[waves.mp4]]"`, `background-video-loop=true` | Video |
| `background-iframe="https://…"` | Website |

On a color, the text turns light or dark by itself. For pictures, videos and gradients, add `class="has-dark-background"` or `class="has-light-background"`.
