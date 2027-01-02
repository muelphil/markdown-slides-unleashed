### Changelog

#### 0.9.0

The first version.

- `<!--slide toc=false-->`, or `toc: false` in a template, leaves headings out of tables of contents
- The command “New presentation” creates a note with a few slides. Presenting, the speaker view and the help are commands, too, and the menu of a note shows its slides
- Commands in HTML comments, or as Liquid tags: columns, quadrants, grids, slots, loops, conditions, values and filters
- Components as notes, built in and your own
- A gray note where a template or component has nothing to show yet, such as “No references yet”
- Theme folders with templates, overlays, values and inheritance. Built in: Meridian, Plain and Paper, each also dark, Terminal, Poster, Chalkboard, and two that look like LaTeX Beamer
- A deck can change the colors of a theme. The command “Choose theme” shows all themes with pictures and keeps or resets these colors, and “Install theme from GitHub” adds others
- Text below the title on the first slide is the subtitle, and `##` only shows on section slides, so it can stand above the title of a slide
- Notes without `---` as slides: with “Split at headings”, each `##` gets a slide that lists its topics, and each `###` the next one
- Captions: `![[image.png]] - Text`, also on slides with `template=wide`, where the image is as large as possible. Photos with a width and height are cut to fit, and `object-position` chooses the part that stays
- Callouts have colors that fit the theme
- The title stays in place while a slide with too much content scrolls
- Footnotes and citations with their own numbers, styles and lists
- Diagrams drawn by Pele, in the colors of the theme, with text sizes that also work for pies, and never larger than the space on the slide
- Charts and diagrams that can also be read on dark slides
- Extensions with their own options: citation keys, captions, whiteboard, slide menu, laser pointer, and your own
- Whiteboard and drawings on slides that are saved, exported and printed
- A speaker view with notes in steps, a whiteboard that the audience sees, and buttons for all tools in the corner of a presentation, also after a tap. They open when the mouse comes near their icon, in the corner you choose. Videos started there play for the audience, and the screen stays on
- Your phone as a remote and laser pointer
- Slides on GitHub Pages, from a repository with only the deck and its images, or with all your presentations and an overview of them
- Settings for all decks, such as the date format, and whether slides have transitions. The command “Open defaults file” opens the file with properties for all decks
- Editor: suggestions, with pictures of templates and components in the theme of the note and values to start from, previews of values, links to templates and components
- Draw grids on a slide, and settings for a slide in YAML
- Obsidian comments (`%%…%%`) on their own lines are speaker notes
- Command line: `serve`, `check`, `build`, `install` and `pictures`, also as a download for other editors
- Skills for AI agents: create slides, make a theme, and make one from a PowerPoint file
- Everything the plugin needs is in `main.js`, and nothing is downloaded at the start. Pages load only the libraries that their slides need
