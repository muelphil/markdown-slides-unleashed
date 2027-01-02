# Guide for agents

Slides Unleashed (`slides-unleashed`) is an Obsidian plugin and a command line tool that turns Markdown notes into reveal.js presentations.

This page says where things are and what to watch out for. It does not repeat what other files explain, so open the one for your task.

## Find your task

| Task | Read |
| --- | --- |
| Change the plugin | [CONTRIBUTING.md](CONTRIBUTING.md): folders, commands, how a deck becomes a presentation, where new features go |
| Write or fix a deck | Skill [create-slides](skills/create-slides/SKILL.md) |
| Make or change a theme | Skill [create-theme](skills/create-theme/SKILL.md) |
| Make a theme from a PowerPoint file | Skill [pptx-to-theme](skills/pptx-to-theme/SKILL.md) |
| Write a component or an extension | [docs/extend](docs/extend) |
| Look up syntax, properties, settings, command line | [docs/reference](docs/reference), the “Cheat Sheet” of the website |
| See what each step of the engine does, and tags such as `<grid>` | [design/engine.md](design/engine.md) |

The skills are written for users of the plugin, and ship with it. In this repository, `<plugin>` in them is `build/` after a build, and the themes to change are in `builtin-themes/`.

## How it fits together

- A deck goes through the **compiler** (`src/core`), then the **engine** (`src/markdown`), which makes HTML, and then reveal.js in the browser (`browser`).
- `src/core` knows nothing about Obsidian or files. It gets both through the `DeckHost` interface, which `src/platform` implements for the plugin and the command line.
- **Themes, components, extensions and skills are files, not code.** They ship as they are, and users can write their own in the same way. Prefer them to TypeScript: a new command needs a reason why a component is not enough.
- Everything is packed into `main.js`, and unpacked into the plugin's folder when a new version starts. Nothing is downloaded except a theme that the user installs from GitHub, and slides load nothing from the internet by themselves.

## Built-in themes

- All extend `meridian`. A change there reaches every theme, so look at pictures of several.
- Each sets `vars.primary` and `vars.secondary` as plain colors. Other colors are calculated from them in `theme.yaml`, and CSS uses the variables. Write no color twice.
- All have the same templates, so that decks can switch. A theme with a look of its own has all of them and the overlay in its folder. Only variants, such as `paper-dark`, use those of their base. A test checks this.
- Fonts are in the theme's folder, reduced to the letters needed, with their license.
- After a visible change, build and run `node scripts/theme-previews.mjs <theme>`. The website and the command **Choose theme** show these pictures. A new theme appears on both by itself.

## Before you finish

1. `pnpm fix`, `pnpm types`, `pnpm eslint` and `pnpm test` pass, and `pnpm test` in `browser`.
2. What you changed on slides, you have seen: `node build/cli.js pictures "Feature Tour/Feature Tour.md" --root examples --components Components --slides 3-8 --out <temporary folder>`. It also lists what does not fit.
3. A new feature has a test, a slide in the [example deck](examples/Feature%20Tour/Feature%20Tour.md), a place in `docs`, and a line in [CHANGELOG.md](CHANGELOG.md).
4. A change of syntax is in the skills, too. Agents of users write what they say.
5. The docs are in balance: a small feature is a sentence or a table row where it belongs, not a section, a headline or a new example.
6. `cd docs && pnpm build` passes. Code blocks with the language `slides` are live decks, and the build fails if one has a problem.

## Watch out

- The order of the steps in `engine.ts` matters. Each says why it is where it is.
- The engine keeps finished slides. What a slide depends on must be part of its key.
- Build the browser part (`node build.mjs` in `browser`) before the plugin, which packs it.
- Look at snapshots before you update them with `jest -u`.
- Files can have Windows line ends. Notes of users do, too.

## Code

Biome formats with 4 spaces and double quotes. Keep modules small, and use what is there before you write it again. A comment says why, not what.

Text for users is short and in plain words: settings, messages, docs. Say what a thing does.

## Git and publishing

- `main` is the published plugin. A push to `main` also publishes the website.
- Develop one feature at a time on its own branch, from `main`.
- Push, open pull requests, release and install in a vault only when the user asks.
- This repository is public. Company themes, logos, private notes and local paths do not belong in it.
