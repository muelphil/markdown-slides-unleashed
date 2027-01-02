# Export and share

## PDF

Run **Print or save as PDF**. It opens the deck in your browser as pages, where you print to PDF. Choose *no margins* and turn on *background graphics*. For a handout, set `pdfSeparateFragments: false` in the deck: each slide is one page with all its steps, and not one page for each step.

## A folder that works offline

Run **Export as HTML**. The folder contains an `index.html` and all files it needs. Open it on any computer or upload it to a website. The [command line](/reference/cli) exports several decks at once.

## A website

GitHub can build a website from your decks with every change. [Publish on GitHub](/guide/github)

## A slide in a note

````markdown
```slide
{
    slide: [[Talk]],
    page: 7
}
```
````

`page: 3/2` is the second slide below the third one.

## Other devices

The preview is a small web server on your computer that only your computer can reach. To move the slides with your phone, use the [remote](/guide/presenting#phone-as-a-remote). To open the preview on another device in the same network, set **Settings → Preview → Host** to `0.0.0.0`.

::: warning
The server can read every file in your vault, so everybody in the network can, too. Only do this in networks you trust, and change it back afterwards.
:::
