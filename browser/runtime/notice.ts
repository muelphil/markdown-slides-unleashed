let timer: number;

/** A short message at the bottom of the window. */
export function notify(text: string): void {
    let notice = document.querySelector(".se-notice");
    if (!notice) {
        notice = document.createElement("div");
        notice.className = "se-notice";
        notice.setAttribute("role", "status");
        document.body.append(notice);
    }
    notice.textContent = text;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => notice.remove(), 4000);
}
