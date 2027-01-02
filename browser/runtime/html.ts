/**
 * Turns text into elements. It is read as the content of a page, because
 * spaces, comments and styles at the start would get lost otherwise.
 */
export function toElements(html: string): DocumentFragment {
    const page = `<!doctype html><body>${html}`;
    const { body } = new DOMParser().parseFromString(page, "text/html");
    const elements = document.createDocumentFragment();
    elements.append(...body.childNodes);
    return elements;
}
