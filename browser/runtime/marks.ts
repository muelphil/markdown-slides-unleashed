const MEDIA = ":scope > img, :scope > video";
/** With a size that the author wrote */
const SIZED = ".slides .se-figure img[style*='width']";
const CHECKBOX = "input[type='checkbox']";

/** What can be next to a diagram that has the slide for itself. */
const TITLES = "h1, h2, h3, h4, h5, h6, aside.notes, style, .se-footnotes";

/**
 * Classes for parts that a theme styles by what is in them, as Markdown
 * leaves no other way to name them.
 */
export function markParts(root: ParentNode): void {
    for (const item of root.querySelectorAll(".slides li")) {
        const box = `:scope > ${CHECKBOX}, :scope > p > ${CHECKBOX}`;
        if (item.querySelector(box)) item.classList.add("se-task");
    }
    for (const paragraph of root.querySelectorAll(".slides p")) {
        if (!paragraph.querySelector(MEDIA)) continue;
        paragraph.classList.add("se-media");
        const [first, ...others] = paragraph.children;
        if (first.matches("img") && others.length === 0) {
            paragraph.classList.add("se-single-image");
        }
    }
    for (const image of root.querySelectorAll(SIZED)) {
        image.closest(".se-figure").classList.add("se-sized");
    }
    for (const diagram of root.querySelectorAll(".slides .mermaid")) {
        const others = [...diagram.parentElement.children].filter(
            (element) => element !== diagram && !element.matches(TITLES),
        );
        if (others.length === 0) diagram.classList.add("se-alone");
    }
}
