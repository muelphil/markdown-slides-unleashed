# Contributing

## Set up

You need Node 22 or newer and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/muelphil/markdown-slides-unleashed.git
cd markdown-slides-unleashed
pnpm install
pnpm build
```

The browser part is built first, because the plugin packs it into `main.js`. It has its own packages and tests: run `node build.mjs --watch` and `pnpm test` in `browser`.

| Command | Effect |
| --- | --- |
| `pnpm dev` | Build on every change, into `build` or `$OUTDIR` |
| `pnpm test` | Unit tests. `pnpm jest test/core` runs some of them |
| `pnpm fix` | Format and sort imports |
| `pnpm types` | Check types, which the tests do not |
| `pnpm eslint` | Obsidian's rules for plugins |
| `pnpm build` | Check, build the browser part and the plugin, test |

To try it in Obsidian, set `OUTDIR` to `.obsidian/plugins/slides-unleashed` in a test vault and run `pnpm dev`. The [Hot Reload](https://github.com/pjeby/hot-reload) plugin then loads each change.

Without Obsidian: `node build/cli.js serve "Feature Tour/Feature Tour.md" --root examples --components Components --open`

## Where things are

| Folder | Contents |
| --- | --- |
| `src/core` | Compiler: commands, values, components, themes, references. Knows nothing about Obsidian |
| `src/markdown` | Engine: turns the Markdown of a slide into HTML |
| `src/presentation` | Page, export and server |
| `src/obsidian` | The plugin: commands, preview, settings |
| `src/editor` | Suggestions, previews and links in the editor |
| `src/platform` | Access to files and settings, shared by the plugin and the command line |
| `src/cli` | Command line |
| `browser` | Everything that runs in the browser: reveal.js, its plugins, our scripts and styles. `patchReveal.mjs` changes a few lines of reveal.js while it is built |
| `scripts` | Pictures of the themes |
| `components`, `extensions`, `builtin-themes`, `skills` | Shipped with the plugin as they are |
| `examples` | Example deck, also used on the website |
| `docs` | Website |

`packFiles.mjs` packs the browser part and the shipped folders into `main.js`. On its first start, a new version unpacks them into the plugin's folder (`src/platform/packedFiles.ts`). Nothing is downloaded.

## How a deck becomes a presentation

1. **Compiler** (`src/core/compile.ts`): resolves includes, splits the deck, renders values, components, templates and references. Reports problems with slide and file.
2. **Engine** (`src/markdown/engine.ts`): turns each slide into HTML. The steps are functions from text to text in `src/markdown/steps`, and `engine.ts` lists them in their order. Code and math are set aside before, so that no step changes them.
3. **Page** (`src/presentation/page.ts`): puts the slides into a page with the theme and the libraries that `libraries.ts` finds necessary.
4. **Browser** (`browser/runtime/index.ts`): gives elements the attributes from their annotations, starts reveal.js, and draws diagrams and charts.

Results are kept, because the editor, the preview and the speaker view ask for the same deck. The host (`src/platform/host.ts`) keeps the files it has read, `DeckService` the compiled decks, and the engine each slide, until `host.changed(path)` says that a file is different.

What each step of the engine does is in [design/engine.md](design/engine.md).

## Adding something

Try them in this order:

1. **A component**: a note in `components`. No code needed.
2. **An extension** in `extensions/`, for behavior that users may turn off
3. **The compiler**, for new commands and values
4. **A step of the engine**, for Markdown that Obsidian has and slides do not. Write a function in `src/markdown/steps`, and add it to `engine.ts` at the right place.
5. **The browser part**, for what happens during a presentation. Import new files in `browser/runtime/index.ts`.

Add a test in `test`, a slide in the example deck, and a line in the documentation. Look at snapshots before you update them with `pnpm jest -u`.

## Documentation

```bash
cd docs
pnpm install
pnpm dev
```

Build the plugin first. A code block with the language `slides` shows a live deck above its source. It can use the notes in `examples` and `docs/vault`. `pnpm build` fails if such a deck has a problem.

## Pull requests

- One change per pull request, with the reason for it.
- `pnpm fix`, `pnpm types`, `pnpm eslint` and `pnpm build` pass.

## Release

```bash
npm version minor
git push --follow-tags
```

`npm version` updates `package.json`, `manifest.json` and `versions.json`, and makes a tag. The tag starts a workflow that builds the plugin and drafts a release. Write the notes and publish it. Add the changes to `CHANGELOG.md` before.
