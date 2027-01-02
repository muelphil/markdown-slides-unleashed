import type { SlideContext } from "./types";

/** Address at which a server gives out files from outside the vault. */
export const LOCAL_FILES = "/local-file-url";

/** Address of a file for a page. A link that leads nowhere stays. */
export function mediaAddress(
    link: string,
    { host, media }: SlideContext,
): string {
    const path = decode(link).replace(/^file:\/\/(?=\/)/, LOCAL_FILES);
    const address = host.findMediaFile(path) || path;
    media.add(address);
    return address;
}

function decode(link: string): string {
    try {
        return decodeURI(link);
    } catch {
        return link;
    }
}
