import { existsSync, readFileSync } from "node:fs";
import {
    createServer,
    type IncomingMessage,
    type Server,
    type ServerResponse,
} from "node:http";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { LOCAL_FILES } from "../markdown/links";
import { writeDeckData } from "../platform/deckData";
import { BUILTIN_THEMES, type SlidesHost } from "../platform/host";
import {
    type Invitation,
    type LoadedFile,
    PhoneRemote,
    type RemoteMessage,
} from "../remote/phoneRemote";
import {
    type Answer,
    answerFile,
    contentType,
    html,
    RequestError,
    readBody,
    readJson,
    send,
    within,
} from "./answers";
import { DECK_DATA, DeckRenderer, LIVE_RELOAD } from "./render";

/** The extension that has the button for it. */
const PHONE = "phone-remote";
/** Pages that a phone can move, the best one first. */
const ROLES = ["deck", "preview", "speaker"];
/** Folders that come from the plugin, not from the vault. */
const PLUGIN_FOLDERS = new Set(["plugin", "dist", "css", BUILTIN_THEMES]);
/** Addresses of slides inside of notes start with this. */
const EMBED = "embed/";
/** What "localhost" means. Browsers may try either. */
const LOOPBACK = ["127.0.0.1", "::1"];
/** Bytes that pages may send, and extensions may save. */
const SMALL = 1024 * 1024;
const LARGE = 32 * SMALL;
/** Address of slides that are only there to take pictures of them. */
const SAMPLE = `${LIVE_RELOAD}/sample`;

/** Gives out decks and their files, and tells open pages about changes. */
export class SlidesServer {
    private servers: Server[] = [];
    private renderer: DeckRenderer;
    /** The deck that was shown last. Files next to it need no folder. */
    private deck: string | null = null;
    /** Open pages, and what they show. They reload when a note changes. */
    private readonly listeners = new Map<ServerResponse, string>();
    /** What browsers on this computer have loaded. */
    private readonly loaded = new Set<string>();
    private readonly remote: PhoneRemote;
    /** Markdown of the slides to take pictures of. */
    private sample: string | null = null;

    constructor(
        private host: SlidesHost,
        private readonly address: URL,
    ) {
        this.renderer = new DeckRenderer(host);
        this.remote = new PhoneRemote(
            {
                send: (message) => this.sendRemote(message),
                onConnection: (connected) => this.announceConnection(connected),
                load: (url, range) => this.loadAgain(url, range),
            },
            {
                readPage: () =>
                    readFileSync(
                        path.join(host.pluginDirectory, "plugin/phone.html"),
                        "utf-8",
                    ),
                port: this.port + 1,
                hasPreview: () =>
                    this.host.settings.extensionOptions[PHONE]?.preview !==
                    false,
            },
        );
    }

    /** After a change of settings. Open pages stay connected. */
    use(host: SlidesHost): void {
        this.host = host;
        this.renderer = new DeckRenderer(host);
    }

    private get port(): number {
        return Number(this.address.port) || 80;
    }

    /** Answer on this server, until it is closed. */
    private createServer(): Server {
        return createServer((request, response) => {
            this.handle(request, response).catch((error: unknown) => {
                const status =
                    error instanceof RequestError ? error.status : 500;
                if (status === 500) {
                    console.error(
                        "Slides Unleashed server",
                        request.url,
                        error,
                    );
                }
                if (response.headersSent) response.destroy();
                else send(response, { status, body: String(error) });
            });
        });
    }

    private async handle(
        request: IncomingMessage,
        response: ServerResponse,
    ): Promise<void> {
        const { method = "GET" } = request;
        const url = new URL(request.url ?? "/", "http://slides");
        if (method === "PUT") {
            send(response, await this.save(pathOf(url), request));
            return;
        }
        if (method !== "GET" && method !== "HEAD") {
            send(response, { status: 405 });
            return;
        }
        if (url.pathname === SAMPLE && this.sample !== null) {
            const page = this.renderer.render("Sample.md", {
                sample: this.sample,
            });
            send(response, html(page.html));
            return;
        }
        if (url.pathname === LIVE_RELOAD) {
            this.listen(response, url.searchParams.get("role") ?? "deck");
            return;
        }
        const answer = await this.answer(url, request);
        if (method === "GET" && isLocal(request) && answer.status < 400) {
            this.loaded.add(url.pathname);
        }
        send(response, answer, method === "HEAD");
    }

    /** Keep the connection, to tell the page when to reload. */
    private listen(response: ServerResponse, role: string): void {
        response.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
        });
        response.write("retry: 1000\n\n");
        this.listeners.set(response, role);
        if (role === "speaker" && this.remote.isConnected) {
            writeConnection(response, true);
        }
        response.on("close", () => {
            this.listeners.delete(response);
            this.watchPage();
        });
        this.watchPage();
    }

    /** What pages send. Only those on this computer may. */
    private async save(
        target: string,
        request: IncomingMessage,
    ): Promise<Answer> {
        if (!isLocal(request)) return { status: 403 };
        if (target === `${LIVE_RELOAD}/state`) {
            this.remote.update(await readJson(request, SMALL));
            return { status: 204 };
        }
        if (target === `${LIVE_RELOAD}/phone`) {
            if (!this.hasPhoneRemote) return { status: 403 };
            return {
                status: 200,
                headers: { "Content-Type": "application/json; charset=utf-8" },
                body: JSON.stringify(await this.invitePhone()),
            };
        }
        const [, id, deck] =
            new RegExp(`^${DECK_DATA}/([^/]+)/(.+)$`).exec(target) ?? [];
        if (!id) return { status: 404 };
        const file = this.deckFile(deck);
        if (!file) return { status: 403 };
        writeDeckData(file, id, await readJson(request, LARGE));
        return { status: 204 };
    }

    /** Pages and files. */
    private async answer(
        url: URL,
        request: Pick<IncomingMessage, "headers">,
    ): Promise<Answer> {
        const target = pathOf(url).slice(1);
        if (target === "") {
            return this.deck === null
                ? html(NOTHING_TO_SHOW)
                : this.page(this.deck, url);
        }
        const [folder] = target.split("/", 1);
        if (PLUGIN_FOLDERS.has(folder) && target.includes("/")) {
            const file = within(
                path.join(this.host.pluginDirectory, folder),
                target.slice(folder.length + 1),
            );
            return file ? answerFile(file, request) : { status: 403 };
        }
        const isLocalFile = `/${target}`.startsWith(LOCAL_FILES);
        if (isLocalFile) return this.answerLocalFile(`/${target}`);
        if (target.endsWith(".md")) {
            const isEmbed = target.startsWith(EMBED);
            const link = isEmbed ? target.slice(EMBED.length) : target;
            const file = within(this.host.vaultDirectory, link);
            if (!file) return { status: 403 };
            if (!existsSync(file)) return { status: 404 };
            if (!isEmbed) this.deck = link;
            return this.page(link, url, isEmbed);
        }
        // Next to the deck, or from the vault.
        const beside = path.posix.join(
            path.posix.dirname(this.deck ?? ""),
            target,
        );
        const [own, file] = [beside, target].map((link) =>
            within(this.host.vaultDirectory, link),
        );
        if (own && existsSync(own)) return answerFile(own, request);
        return file ? answerFile(file, request) : { status: 403 };
    }

    private page(deck: string, url: URL, embed = false): Answer {
        const print = url.searchParams.has("print-pdf");
        return html(this.renderer.render(deck, { print, embed }).html);
    }

    /** A file from outside the vault that a slide shows. */
    private async answerLocalFile(target: string): Promise<Answer> {
        const link = target.replace(LOCAL_FILES, "file://");
        const body = await this.host.fetchLocalFile(link);
        if (!body) return { status: 404 };
        return {
            status: 200,
            headers: { "Content-Type": contentType(link) },
            body,
        };
    }

    /** A note in the vault, or null for anything else. */
    private deckFile(link: string): string | null {
        const vault = path.resolve(this.host.vaultDirectory);
        const file = path.resolve(vault, link);
        const isDeck =
            file.startsWith(vault + path.sep) &&
            file.endsWith(".md") &&
            existsSync(file);
        return isDeck ? file : null;
    }

    /** Reload pages in browsers. The preview pane reloads itself. */
    reloadBrowsers(): void {
        for (const response of this.listeners.keys()) {
            response.write("event: reload\ndata: \n\n");
        }
    }

    get hasPhoneRemote(): boolean {
        return this.host.settings.extensions[PHONE] === true;
    }

    /** Links for a phone. They open a port to the network. */
    invitePhone(): Promise<Invitation[]> {
        return this.remote.invite();
    }

    /** The page that a phone moves. The others follow it. */
    private get presentingPage(): ServerResponse | undefined {
        const pages = [...this.listeners].reverse();
        return ROLES.map(
            (role) => pages.find(([, own]) => own === role)?.[0],
        ).find(Boolean);
    }

    private sendRemote(message: RemoteMessage): void {
        const page = this.presentingPage;
        if (page) writeEvent(page, "remote", message);
    }

    /** Pages come and go while a phone is connected. */
    private watchPage(): void {
        if (this.remote.isConnected) this.sendRemote({ watch: true });
    }

    /** Pages that show the code close it. */
    private announceConnection(connected: boolean): void {
        this.onPhone?.(connected);
        for (const [page, role] of this.listeners) {
            if (role !== "speaker") continue;
            writeConnection(page, connected);
        }
    }

    /** For the window in Obsidian that shows the code. */
    onPhone: ((connected: boolean) => void) | null = null;

    /**
     * A phone only gets what the presentation has loaded on this computer, not
     * every file in the vault.
     */
    private async loadAgain(
        url: string,
        range?: string,
    ): Promise<LoadedFile | null> {
        if (!this.loaded.has(new URL(url, "http://slides").pathname))
            return null;
        const answer = await this.answer(new URL(url, "http://slides"), {
            headers: range ? { range } : {},
        });
        const headers = Object.fromEntries(
            Object.entries(answer.headers ?? {}).map(([name, value]) => [
                name.toLowerCase(),
                value,
            ]),
        );
        return { status: answer.status, headers, body: await readBody(answer) };
    }

    get running(): boolean {
        return this.servers.some((server) => server.listening);
    }

    /** Where a browser on this computer finds slides that are no note. */
    showSample(markdown: string): string {
        this.sample = markdown;
        return new URL(SAMPLE, this.address).href;
    }

    /** Address of a deck by its path in the vault. */
    addressOf(deck: string): URL {
        const url = new URL(this.address);
        url.pathname = deck.split("/").map(encodeURIComponent).join("/");
        return url;
    }

    /** The latest start or stop. The next one waits for it. */
    private change: Promise<void> = Promise.resolve();

    start(): Promise<void> {
        this.change = this.change.then(() => this.open());
        return this.change;
    }

    /** Also while it is still starting. Otherwise it would keep the port. */
    stop(): Promise<void> {
        this.change = this.change.then(() => this.close());
        return this.change;
    }

    private async open(): Promise<void> {
        if (this.running) return;
        try {
            await this.bind();
        } catch (error) {
            console.error("Slides Unleashed: the server did not start", error);
            this.host.notify(
                `Port ${this.port} is already used by another program. Close it, or choose another port in the settings of Slides Unleashed`,
                10_000,
            );
        }
    }

    /** After a reload of the plugin, the old server may still be closing. */
    private async bind(attempts = 8): Promise<void> {
        const { hostname } = this.address;
        const hosts = hostname === "localhost" ? LOOPBACK : [hostname];
        for (const host of hosts) {
            try {
                this.servers.push(await this.listenOn(host));
            } catch (error) {
                const { code } = error as NodeJS.ErrnoException;
                const isUsed = code === "EADDRINUSE";
                // Some computers have only one of them.
                if (this.servers.length > 0 && !isUsed) continue;
                await this.closeServers();
                if (!isUsed || attempts <= 1) throw error;
                await sleep(250);
                await this.bind(attempts - 1);
                return;
            }
        }
    }

    private listenOn(host: string): Promise<Server> {
        return new Promise((resolve, reject) => {
            const server = this.createServer().once("error", reject);
            server.listen(this.port, host, () => {
                server.off("error", reject);
                resolve(server);
            });
        });
    }

    private async close(): Promise<void> {
        await this.remote.stop();
        // Open event streams would keep the server from closing.
        for (const response of this.listeners.keys()) response.end();
        await this.closeServers();
    }

    private async closeServers(): Promise<void> {
        const closing = this.servers.map(
            (server) =>
                new Promise<void>((resolve) => {
                    server.close(() => resolve());
                    server.closeAllConnections();
                }),
        );
        this.servers = [];
        await Promise.all(closing);
    }
}

/** Whether a request comes from this computer. */
function isLocal({ socket }: IncomingMessage): boolean {
    return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        socket.remoteAddress ?? "",
    );
}

function pathOf({ pathname }: URL): string {
    try {
        return decodeURIComponent(pathname);
    } catch {
        throw new RequestError(400);
    }
}

function writeEvent(page: ServerResponse, name: string, data: unknown): void {
    page.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

function writeConnection(page: ServerResponse, connected: boolean): void {
    writeEvent(page, "remote", { to: PHONE, data: { connected } });
}

const NOTHING_TO_SHOW = `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<title>Slides Unleashed</title>
<p>No slides yet. Open a note in Obsidian and choose “Show slides”.</p>
</html>`;
