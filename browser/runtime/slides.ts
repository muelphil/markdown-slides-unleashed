import { toElements } from "./html";

/** Undoes what the page does to have HTML in a script. */
const SHOWN = /<\\(?=!--|\/?script)/gi;
/** Browsers refuse others with an error, and then no slide would show. */
const NAME = /^[a-z_][\w:.-]*$/i;
const SETTINGS = /^\s*\.(slide|element):([\s\S]*)$/;

/** Puts the HTML of each slide into its section, before Reveal starts. */
export function placeSlides(root: ParentNode): void {
    for (const section of root.querySelectorAll<HTMLElement>(
        "section[data-slide]",
    )) {
        const html = section.textContent.replace(SHOWN, "<");
        section.removeAttribute("data-slide");
        fill(section, html);
    }
}

/** HTML from the compiler, with what its comments say about elements. */
export function fill(element: HTMLElement, html: string): HTMLElement {
    element.replaceChildren(toElements(html));
    const comments = document.createNodeIterator(
        element,
        NodeFilter.SHOW_COMMENT,
    );
    for (let node = comments.nextNode(); node; node = comments.nextNode()) {
        const [, kind, text] = SETTINGS.exec(node.nodeValue) ?? [];
        if (!kind) continue;
        merge(
            kind === "slide" ? element : targetOf(node as Comment),
            readAttributes(text),
        );
        (node as Comment).remove();
    }
    return element;
}

/** The element before the comment, or the one that it is in. */
function targetOf(comment: Comment): HTMLElement {
    let before = comment.previousElementSibling;
    while (before?.tagName === "BR") before = before.previousElementSibling;
    return (before as HTMLElement | null) ?? comment.parentElement;
}

function readAttributes(text: string): Attr[] {
    const { firstElementChild } = toElements(`<i ${text}></i>`);
    const attributes: Iterable<Attr> = firstElementChild?.attributes ?? [];
    return [...attributes].filter(({ name }) => NAME.test(name));
}

/** Classes and styles come on top of those that are there. */
function merge(element: HTMLElement, attributes: Attr[]): void {
    for (const { name, value } of attributes) {
        if (name === "class") {
            element.classList.add(...value.split(/\s+/).filter(Boolean));
        } else if (name === "style") {
            element.style.cssText += `;${value}`;
        } else element.setAttribute(name, value);
    }
}
