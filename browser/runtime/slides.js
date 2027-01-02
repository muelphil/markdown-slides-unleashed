/** Undoes what the page does to have HTML in a script. */
const SHOWN = /<\\(?=!--|\/?script)/gi;
/** Browsers refuse others with an error, and then no slide would show. */
const NAME = /^[a-z_][\w:.-]*$/i;
const SETTINGS = /^\s*\.(slide|element):([\s\S]*)$/;

/** Puts the HTML of each slide into its section, before Reveal starts. */
export function placeSlides(root) {
    for (const section of root.querySelectorAll("section[data-slide]")) {
        const html = section.textContent.replace(SHOWN, "<");
        section.removeAttribute("data-slide");
        fill(section, html);
    }
}

/** HTML from the compiler, with what its comments say about elements. */
export function fill(element, html) {
    element.innerHTML = html;
    const comments = document.createNodeIterator(
        element,
        NodeFilter.SHOW_COMMENT,
    );
    for (let node = comments.nextNode(); node; node = comments.nextNode()) {
        const [, kind, text] = SETTINGS.exec(node.data) ?? [];
        if (!kind) continue;
        merge(
            kind === "slide" ? element : targetOf(node),
            readAttributes(text),
        );
        node.remove();
    }
    return element;
}

/** The element before the comment, or the one that it is in. */
function targetOf(comment) {
    let before = comment.previousElementSibling;
    while (before?.tagName === "BR") before = before.previousElementSibling;
    return before ?? comment.parentElement;
}

function readAttributes(text) {
    const template = document.createElement("template");
    template.innerHTML = `<i ${text}></i>`;
    const { attributes = [] } = template.content.firstElementChild ?? {};
    return [...attributes].filter(({ name }) => NAME.test(name));
}

/** Classes and styles come on top of those that are there. */
function merge(element, attributes) {
    for (const { name, value } of attributes) {
        if (name === "class") {
            element.classList.add(...value.split(/\s+/).filter(Boolean));
        } else if (name === "style") {
            element.style.cssText += `;${value}`;
        } else element.setAttribute(name, value);
    }
}
