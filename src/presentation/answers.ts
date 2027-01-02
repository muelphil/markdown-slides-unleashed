import { createReadStream, type ReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { mediaType } from "../markdown/mediaTypes";

/** What the server sends back. */
export interface Answer {
    status: number;
    headers?: Record<string, string | number>;
    body?: string | Uint8Array | ReadStream;
}

const TEXT_TYPES: Record<string, string> = {
    css: "text/css",
    csv: "text/csv",
    htm: "text/html",
    html: "text/html",
    js: "text/javascript",
    json: "application/json",
    md: "text/markdown",
    mjs: "text/javascript",
    svg: "image/svg+xml",
    txt: "text/plain",
    vtt: "text/vtt",
    xml: "text/xml",
};
const OTHER_TYPES: Record<string, string> = {
    avif: "image/avif",
    ico: "image/vnd.microsoft.icon",
    m4v: "video/mp4",
    otf: "font/otf",
    pdf: "application/pdf",
    ttf: "font/ttf",
    wasm: "application/wasm",
    woff: "font/woff",
    woff2: "font/woff2",
};

export function contentType(file: string): string {
    const extension = path.extname(file).slice(1).toLowerCase();
    const text = TEXT_TYPES[extension];
    if (text) return `${text}; charset=utf-8`;
    return (
        OTHER_TYPES[extension] ||
        mediaType(`file.${extension}`) ||
        "application/octet-stream"
    );
}

export function html(body: string): Answer {
    return {
        status: 200,
        headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache",
        },
        body,
    };
}

/** A path within a folder, or null when it leads out of it. */
export function within(folder: string, file: string): string | null {
    const root = path.resolve(folder);
    const target = path.resolve(root, `./${file}`);
    const isInside = target === root || target.startsWith(withSlash(root));
    return isInside && !file.includes("\0") ? target : null;
}

const withSlash = (folder: string) =>
    folder.endsWith(path.sep) ? folder : folder + path.sep;

/**
 * A file, the part of it that a video player asks for, or only the news that
 * it is the same as before.
 */
export async function answerFile(
    file: string,
    { headers }: Pick<IncomingMessage, "headers">,
): Promise<Answer> {
    const info = await stat(file).catch((): null => null);
    if (!info?.isFile()) return { status: 404 };
    const { size, mtimeMs } = info;
    const tag = `W/"${size.toString(16)}-${Math.floor(mtimeMs).toString(16)}"`;
    const common = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=0",
        ETag: tag,
    };
    if (headers["if-none-match"] === tag) {
        return { status: 304, headers: common };
    }
    const range = readRange(headers.range, size);
    if (range === "invalid") {
        return { status: 416, headers: { "Content-Range": `bytes */${size}` } };
    }
    const { start, end } = range ?? { start: 0, end: size - 1 };
    return {
        status: range ? 206 : 200,
        headers: {
            ...common,
            "Content-Type": contentType(file),
            "Content-Length": end - start + 1,
            ...(range
                ? { "Content-Range": `bytes ${start}-${end}/${size}` }
                : {}),
        },
        body: size === 0 ? "" : createReadStream(file, { start, end }),
    };
}

/** `bytes=0-99`, `bytes=100-` or `bytes=-100`. Null means the whole file. */
function readRange(
    value: string | undefined,
    size: number,
): { start: number; end: number } | "invalid" | null {
    const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(value ?? "") ?? [];
    if (from === undefined || (from === "" && to === "")) return null;
    const start = from === "" ? Math.max(0, size - Number(to)) : Number(from);
    const end =
        from === "" || to === "" ? size - 1 : Math.min(Number(to), size - 1);
    return start > end ? "invalid" : { start, end };
}

export function send(
    response: ServerResponse,
    { status, headers = {}, body }: Answer,
    onlyHeaders = false,
): void {
    if (typeof body === "string" || body instanceof Uint8Array) {
        headers["Content-Length"] = Buffer.byteLength(body);
    }
    response.writeHead(status, headers);
    if (body === undefined || typeof body === "string") {
        response.end(onlyHeaders ? undefined : body);
    } else if (body instanceof Uint8Array) {
        response.end(onlyHeaders ? undefined : body);
    } else if (onlyHeaders) {
        body.destroy();
        response.end();
    } else {
        // The page may leave before a video has ended.
        response.on("close", () => body.destroy());
        body.on("error", () => response.destroy());
        body.pipe(response);
    }
}

/** The whole body in memory, for a phone. */
export async function readBody({ body }: Answer): Promise<Buffer> {
    if (body === undefined) return Buffer.alloc(0);
    if (typeof body === "string") return Buffer.from(body);
    if (body instanceof Uint8Array) return Buffer.from(body);
    const parts: Buffer[] = [];
    for await (const part of body) parts.push(part as Buffer);
    return Buffer.concat(parts);
}

/** A request that cannot be answered, with the status to say so. */
export class RequestError extends Error {
    constructor(readonly status: number) {
        super(`Status ${status}`);
    }
}

/**
 * Only JSON, because browsers do not let other websites send that without
 * asking first.
 */
export async function readJson(
    request: IncomingMessage,
    limit: number,
): Promise<unknown> {
    const type = request.headers["content-type"] ?? "";
    if (!/^application\/json\b/i.test(type)) throw new RequestError(415);
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of request) {
        size += (part as Buffer).length;
        if (size > limit) throw new RequestError(413);
        parts.push(part as Buffer);
    }
    try {
        return JSON.parse(Buffer.concat(parts).toString("utf-8"));
    } catch {
        throw new RequestError(400);
    }
}
