// "![[plot.png]] - North plot" becomes a figure with a caption. Some keyboards
// and apps make a long dash of it, which works as well.
const CAPTION =
    /^([ \t]*!(?:\[\[[^\]\n]+\]\]|\[[^\]\n]*\]\([^)\n]+\)))[ \t]*(?:-{1,3}|[–—])[ \t]+(\S.*)$/dgm;

module.exports = {
    name: "Captions",
    description: "Turn “![[image.png]] - text” into an image with a caption.",

    before(markdown, { text }) {
        return text.replaceOutsideCode(
            markdown,
            CAPTION,
            ([, image = "", caption = ""]) =>
                [
                    "<!--figure-->",
                    image.trim(),
                    "<!--slot caption-->",
                    caption.trim(),
                    "<!--figure-end-->",
                ].join("\n"),
        );
    },
};
