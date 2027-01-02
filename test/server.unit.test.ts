import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import type { SlidesHost } from "../src/platform/host";
import { SlidesServer } from "../src/presentation/server";
import type { Presentation } from "../src/remote/phoneRemote";

type PhoneLoader = Presentation["load"];

const mockRender = jest.fn((file: string, request: object) => ({
    html: `${file} ${JSON.stringify(request)}`,
}));
jest.mock("../src/presentation/render", () => ({
    DeckRenderer: class {
        render = mockRender;
    },
    DECK_DATA: "/data",
    LIVE_RELOAD: "/live",
}));

const occupy = (port = 0) =>
    new Promise<Server>((resolve, reject) => {
        const server = createServer().once("error", reject);
        server.listen(port, "localhost", () => resolve(server));
    });
const close = (server: Server) =>
    new Promise((resolve) => server.close(resolve));

let folder: string;
let blocker: Server;
let port: number;
let server: SlidesServer;
beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), "slides-server-"));
    blocker = await occupy();
    ({ port } = blocker.address() as AddressInfo);
    const host = {
        vaultDirectory: `${folder}/vault/`,
        pluginDirectory: `${folder}/plugin/`,
        notify: () => {},
        settings: { extensions: {} },
        fetchLocalFile: async (link: string) =>
            link === "file:///a b.svg" ? Buffer.from("<svg/>") : null,
    } as unknown as SlidesHost;
    const url = new URL(`http://localhost:${port}`);
    server = new SlidesServer(host, url);
});
afterEach(async () => {
    await server.stop();
    rmSync(folder, { recursive: true, force: true });
});

describe("port", () => {
    it("is free again when the server is stopped while it starts", async () => {
        await close(blocker);
        void server.start();
        await server.stop();
        expect(server.running).toBe(false);
        await close(await occupy(port));
    });

    it("can be about to be free", async () => {
        const starting = server.start();
        setTimeout(() => blocker.close(), 300);
        await starting;
        expect(server.running).toBe(true);
    });
});

describe("another program", () => {
    it.each(["127.0.0.1", "::1"])("on %s has the port", async (address) => {
        await close(blocker);
        const other = createServer();
        const ready = await new Promise<boolean>((resolve) => {
            other.once("error", () => resolve(false));
            other.listen(port, address, () => resolve(true));
        });
        // A computer without IPv6
        if (!ready) return;
        const log = jest.spyOn(console, "error").mockImplementation();
        await server.start();
        expect(server.running).toBe(false);
        expect(log).toHaveBeenCalled();
        log.mockRestore();
        await close(other);
    });
});

describe("answers", () => {
    const write = (file: string, text: string) => {
        const target = path.join(folder, file);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, text);
    };
    /** Without a browser, which would tidy up the address. */
    const ask = (
        target: string,
        { method = "GET", headers = {}, body = "" } = {},
    ) =>
        new Promise<{
            status: number;
            headers: Record<string, unknown>;
            body: string;
        }>((resolve, reject) => {
            request(
                { host: "localhost", port, path: target, method, headers },
                (response) => {
                    let text = "";
                    response.on("data", (part) => {
                        text += String(part);
                    });
                    response.on("end", () =>
                        resolve({
                            status: response.statusCode ?? 0,
                            headers: response.headers,
                            body: text,
                        }),
                    );
                },
            )
                .on("error", reject)
                .end(body);
        });

    beforeEach(async () => {
        write("secret.txt", "secret");
        write("vault/Talks/My Talk.md", "# Hi");
        write("vault/Talks/film.mp4", "0123456789");
        write("vault/film.mp4", "of the vault");
        write("vault/pictures/a b.svg", "<svg/>");
        write("plugin/dist/reveal.js", "reveal");
        await close(blocker);
        await server.start();
    });

    it("shows decks, also those within others", async () => {
        expect((await ask("/")).body).toContain("No slides yet");
        const deck = await ask("/Talks/My%20Talk.md?print-pdf");
        expect(deck.headers["content-type"]).toBe("text/html; charset=utf-8");
        expect(deck.body).toBe('Talks/My Talk.md {"print":true,"embed":false}');
        expect((await ask("/")).body).toBe(
            'Talks/My Talk.md {"print":false,"embed":false}',
        );
        expect((await ask("/embed/Talks/My%20Talk.md")).body).toBe(
            'Talks/My Talk.md {"print":false,"embed":true}',
        );
        expect((await ask("/Missing.md")).status).toBe(404);
    });

    it("finds files next to the deck, in the vault and in the plugin", async () => {
        expect((await ask("/film.mp4")).body).toBe("of the vault");
        await ask("/Talks/My%20Talk.md");
        expect((await ask("/film.mp4")).body).toBe("0123456789");
        const picture = await ask("/pictures/a%20b.svg");
        expect(picture.headers["content-type"]).toMatch("image/svg+xml");
        expect((await ask("/dist/reveal.js")).body).toBe("reveal");
        expect((await ask("/dist/missing.js")).status).toBe(404);
        expect((await ask("/pictures")).status).toBe(404);
        const local = await ask("/local-file-url/a%20b.svg");
        expect(local.headers["content-type"]).toMatch("image/svg+xml");
        expect(local.body).toBe("<svg/>");
    });

    it("sends a file again only when it has changed", async () => {
        const { headers } = await ask("/film.mp4");
        const known = { "if-none-match": String(headers.etag) };
        const again = await ask("/film.mp4", { headers: known });
        expect(again).toMatchObject({ status: 304, body: "" });
        write("vault/film.mp4", "of the vault, cut");
        expect((await ask("/film.mp4", { headers: known })).status).toBe(200);
    });

    it.each([
        ["bytes=2-4", 206, "234", "bytes 2-4/10"],
        ["bytes=7-", 206, "789", "bytes 7-9/10"],
        ["bytes=-2", 206, "89", "bytes 8-9/10"],
        ["bytes=5-99", 206, "56789", "bytes 5-9/10"],
        ["bytes=10-", 416, "", "bytes */10"],
    ])("sends a part of a video: %s", async (range, status, body, part) => {
        const answer = await ask("/Talks/film.mp4", { headers: { range } });
        expect(answer).toMatchObject({ status, body });
        expect(answer.headers["content-range"]).toBe(part);
    });

    it.each([
        "/../secret.txt",
        "/%2e%2e/secret.txt",
        "/..%2fsecret.txt",
        "/..%5csecret.txt",
        "/dist/..%2f..%2fsecret.txt",
        "/embed/..%2fsecret.md",
        "/film.mp4%00.txt",
        "/%",
    ])("does not leave the vault: %s", async (target) => {
        const { status, body } = await ask(target);
        expect(status).toBeGreaterThanOrEqual(400);
        expect(body).not.toBe("secret");
    });

    it("saves data of extensions, but only as JSON", async () => {
        const save = (target: string, type: string, body = '{"a":1}') =>
            ask(target, {
                method: "PUT",
                headers: { "content-type": type },
                body,
            });
        const deck = "/data/whiteboard/Talks/My%20Talk.md";
        const json = "application/json";
        expect((await save(deck, "text/plain")).status).toBe(415);
        expect((await save(deck, json, "{")).status).toBe(400);
        expect((await save("/data/x/Missing.md", json)).status).toBe(403);
        expect((await save("/elsewhere", json)).status).toBe(404);
        expect((await save(deck, json)).status).toBe(204);
        const file = path.join(folder, "vault/Talks/My Talk.slides.json");
        expect(JSON.parse(readFileSync(file, "utf-8"))).toEqual({
            whiteboard: { a: 1 },
        });
        expect((await ask(deck, { method: "DELETE" })).status).toBe(405);
    });

    it("gives a phone only what this computer has loaded", async () => {
        const load = (target: string, range?: string) =>
            (
                server as unknown as {
                    loadAgain: PhoneLoader;
                }
            ).loadAgain(target, range);
        expect(await load("/pictures/a%20b.svg")).toBeNull();
        await ask("/pictures/a%20b.svg");
        const file = await load("/pictures/a%20b.svg", "bytes=0-3");
        expect(file).toMatchObject({
            status: 206,
            headers: {
                "content-type": "image/svg+xml; charset=utf-8",
                "content-range": "bytes 0-3/6",
            },
        });
        expect(file?.body.toString()).toBe("<svg");
    });

    it("shows slides to take pictures of, which are no deck", async () => {
        const target = "/live/sample";
        expect((await ask(target)).status).toBe(404);
        expect(server.showSample("# A")).toBe(
            `http://localhost:${port}${target}`,
        );
        expect((await ask(target)).body).toBe('Sample.md {"sample":"# A"}');
        expect((await ask("/")).body).toContain("No slides yet");
    });

    it("tells open pages to reload", async () => {
        const text = new Promise<string>((resolve) => {
            request({ host: "localhost", port, path: "/live" }, (response) => {
                response.on("data", (part) => {
                    if (String(part).includes("event")) resolve(String(part));
                    else server.reloadBrowsers();
                });
            }).end();
        });
        expect(await text).toContain("event: reload");
    });
});
