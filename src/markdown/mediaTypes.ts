const TYPES: Record<string, string> = {
    avif: "image/avif",
    bmp: "image/bmp",
    gif: "image/gif",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    png: "image/png",
    svg: "image/svg+xml",
    webp: "image/webp",
    avi: "video/x-msvideo",
    mkv: "video/x-matroska",
    mov: "video/quicktime",
    mp4: "video/mp4",
    mpeg: "video/mpeg",
    ogv: "video/ogg",
    webm: "video/webm",
    flac: "audio/flac",
    m4a: "audio/mp4",
    mp3: "audio/mpeg",
    oga: "audio/ogg",
    ogg: "audio/ogg",
    opus: "audio/ogg; codecs=opus",
    wav: "audio/wav",
};

/** MIME type of a picture, video or sound, or empty for other files. */
export function mediaType(file: string): string {
    const ending = /\.(\w+)$/.exec(file)?.[1].toLowerCase() ?? "";
    return TYPES[ending] ?? "";
}
