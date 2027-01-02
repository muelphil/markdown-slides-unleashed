import type { SlideContext } from "./types";

/** Address at which a server gives out files from outside the vault. */
export const LOCAL_FILES = "/local-file-url";

/** Address of a file for a page. A link that leads nowhere stays. */
export function mediaAddress(
    link: string,
    { host, media }: SlideContext,
): string {
    const path = decode(link).replace(/^file:\/\/(?=\/)/, LOCAL_FILES);
    const address = host.findMediaFile(path);
    if (!address) {
        // `picture.png#center` is for the CSS of a vault.
        const file = withoutPart(path);
        const found = file !== path && host.findMediaFile(file);
        if (found) {
            media.add(found);
            return found + path.slice(file.length);
        }
    }
    media.add(address || path);
    return address || path;
}

/** Without what follows the name of a file, such as `#center`. */
export function withoutPart(link: string): string {
    return link.replace(/#[^#/]*$/, "");
}

function decode(link: string): string {
    try {
        return decodeURI(link);
    } catch {
        return link;
    }
}
